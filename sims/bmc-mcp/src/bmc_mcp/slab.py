"""The slice of a 3D phantom that a 2D sequence is simulated on.

The ``simulate`` settings ``slice`` (mm from the phantom centre along the slice normal), ``orientation``
and ``fov`` (side in mm of the centred square in-plane region) are parsed once into a
:class:`SlicePrescription`; :func:`cut_slab` applies it to arrays indexed ``[x, y, z]``.

This module is the same in the bmc-mcp and mrzero-mcp packages (they share no library); keep the two copies identical.
"""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any, Mapping, Sequence

import numpy as np

#: Array axes (u, v, normal) of each orientation; arrays are indexed [x, y, z].
AXES = {"axial": (0, 1, 2), "coronal": (0, 2, 1), "sagittal": (1, 2, 0)}
#: Settings keys that make up a prescription.
SETTINGS_KEYS = ("slice", "orientation", "fov")
#: Tissue fraction (gm + wm) at which a voxel counts as brain when looking for the middle of the brain.
BRAIN_THRESHOLD = 0.5


class SliceError(ValueError):
    """The slice prescription is invalid or outside the phantom; the message is shown to the user."""


def _number(key: str, value: Any) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise SliceError(f"{key} must be a finite number, got {value!r}")
    return float(value)


@dataclass(frozen=True)
class SlicePrescription:
    """Which slab of a 3D phantom to simulate. ``None`` position: the middle of the brain; ``None`` fov: the whole phantom."""

    orientation: str = "axial"
    position: float | None = None  # mm from the phantom centre along the normal
    fov: float | None = None  # mm, side of the in-plane square

    @classmethod
    def given(cls, raw: Mapping[str, Any]) -> bool:
        return any(raw.get(key) is not None for key in SETTINGS_KEYS)

    @classmethod
    def parse(cls, raw: Mapping[str, Any]) -> "SlicePrescription":
        orientation = raw.get("orientation")
        if orientation is None:
            orientation = "axial"
        if orientation not in AXES:
            raise SliceError(f"orientation must be one of {', '.join(AXES)}, got {orientation!r}")
        position = None if raw.get("slice") is None else _number("slice", raw["slice"])
        fov = None if raw.get("fov") is None else _number("fov", raw["fov"])
        if fov is not None and fov <= 0:
            raise SliceError(f"fov must be greater than 0 mm, got {fov:g}")
        return cls(orientation, position, fov)


def _extent(n: int, size: float, fov_mm: float | None) -> int:
    """Voxels of an in-plane axis kept for a centred region of ``fov_mm``: same parity as ``n`` so the crop stays centred."""
    if fov_mm is None:
        return n
    kept = n - 2 * round((n - fov_mm / size) / 2)
    return int(min(n, max(kept, 1 if n % 2 else 2)))


def cut_slab(arrays: Sequence[np.ndarray], fov: Sequence[float], prescription: SlicePrescription,
             brain: np.ndarray | None = None) -> tuple[list[np.ndarray], dict]:
    """Cut one voxel-thick slab out of arrays indexed ``[..., x, y, z]`` (leading axes are kept).

    ``fov`` is the phantom extent (x, y, z) in metres; ``brain`` is the gm + wm fraction map used to
    find the default position: the middle, along the normal, of the planes holding a voxel at or above
    :data:`BRAIN_THRESHOLD` (the phantom centre without a map or without such a voxel).
    Returns the arrays with axes ``[..., u, v, normal]`` (normal length 1) and the applied slice in mm:
    ``{"orientation", "position", "thickness", "fov": [u, v]}``, the position being the slab centre.
    """
    au, av, normal = AXES[prescription.orientation]
    shape = arrays[0].shape[-3:]
    sizes = [fov[a] * 1e3 / shape[a] for a in range(3)]  # voxel size in mm
    n, dw = shape[normal], sizes[normal]
    position = prescription.position
    if position is None:
        position = 0.0
        if brain is not None:
            planes = np.flatnonzero((brain >= BRAIN_THRESHOLD).any(axis=tuple(a for a in range(3) if a != normal)))
            if len(planes) > 0:
                position = ((planes[0] + planes[-1] + 1) / 2 - n / 2) * dw
    half = n * dw / 2
    if not -half <= position <= half:
        raise SliceError(f"slice position {position:g} mm is outside the phantom: the {prescription.orientation} range is "
                         f"-{half:g} to {half:g} mm from the centre")
    # Rounded first: a position on a voxel boundary (float32 phantom extents blur it by ~1e-7) belongs to the upper voxel.
    k = min(int(math.floor(round(position / dw + n / 2, 6))), n - 1)
    keep = {a: _extent(shape[a], sizes[a], prescription.fov) for a in (au, av)}
    cut = []
    for array in arrays:
        lead = array.ndim - 3
        index = [slice(None)] * array.ndim
        for axis, count in keep.items():
            start = (shape[axis] - count) // 2
            index[lead + axis] = slice(start, start + count)
        index[lead + normal] = slice(k, k + 1)
        order = [*range(lead), *(lead + a for a in (au, av, normal))]
        cut.append(np.ascontiguousarray(array[tuple(index)].transpose(order)))
    applied = {"orientation": prescription.orientation, "position": round((k + 0.5 - n / 2) * dw, 3), "thickness": round(dw, 3),
               "fov": [round(keep[au] * sizes[au], 3), round(keep[av] * sizes[av], 3)]}
    return cut, applied
