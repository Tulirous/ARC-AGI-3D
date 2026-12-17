"""Export the current robot's visual geometry and per-tick transforms for Three.js."""
import base64
import numpy as np
import mujoco

# Keep the mesh in its compiled local MuJoCo axes. Rotate the finished world pose
# into game axes only once, including the local offsets MuJoCo computed for STL.
_GAME = np.array([[0., 1., 0.], [0., 0., 1.], [1., 0., 0.]])
_SHAPES = {2: 'sphere', 3: 'capsule', 4: 'ellipsoid', 5: 'cylinder', 6: 'box', 7: 'mesh'}


def _visual_ids(s):
    m = s.model
    names = getattr(s, 'body_names', None)
    if not names:
        names = getattr(s.robot, 'body_names', None)
    if not names:
        raise ValueError('Robot body list is unavailable')
    bodies = [m.body(name).id for name in names]
    keep = np.isin(m.geom_bodyid, bodies) & (m.geom_rgba[:, 3] > 0)
    # G1 uses group 1 for visuals, and repeats some meshes as collision hulls
    # in group 0. Both arm robots use group 2 with transparent collisions.
    keep &= (m.geom_group == (1 if s.robot.robot_id == 'g1' else 2))
    result = np.flatnonzero(keep)
    if not result.size:
        raise ValueError('No visible robot geometries')
    return result


def _b64(array):
    return base64.b64encode(array.tobytes()).decode('ascii')


def _mesh(m, mid):
    v0, nv = int(m.mesh_vertadr[mid]), int(m.mesh_vertnum[mid])
    f0, nf = int(m.mesh_faceadr[mid]), int(m.mesh_facenum[mid])
    points = m.mesh_vert[v0:v0+nv].reshape(nv, 3).astype(np.float64)
    faces = m.mesh_face[f0:f0+nf].reshape(nf, 3)
    if not nv or not nf or faces.min() < 0 or faces.max() >= nv or not np.isfinite(points).all():
        raise ValueError('Invalid robot mesh')
    lo = points.min(axis=0)
    step = np.ptp(points, axis=0) / 65535
    quant = np.rint((points - lo) / np.where(step > 0, step, 1.)).clip(0, 65535)
    wide = nv > 65535
    return dict(origin=lo.tolist(), step=step.tolist(), vertices=_b64(quant.astype('<u2')),
                indices=_b64(faces.astype('<u4' if wide else '<u2')), wide=wide)


def robot_create(s):
    """Return JSON-ready geometry once per fresh simulation. No scene bodies."""
    m = s.model
    geoms, meshes = [], {}
    for i in _visual_ids(s):
        gid = int(i)
        shape = _SHAPES[int(m.geom_type[gid])]
        rgba = m.geom_rgba[gid]
        material = int(m.geom_matid[gid])
        if material >= 0 and np.allclose(rgba, [.5, .5, .5, 1.]):
            rgba = m.mat_rgba[material]
        item = dict(gid=gid, link=m.body(int(m.geom_bodyid[gid])).name,
                    name=m.geom(gid).name, shape=shape,
                    size=m.geom_size[gid].tolist(), rgba=rgba.tolist())
        if shape == 'mesh':
            mid = int(m.geom_dataid[gid])
            item.update(mid=mid, mesh=m.mesh(mid).name)
            if mid not in meshes:
                meshes[mid] = _mesh(m, mid)
        geoms.append(item)
    return dict(geoms=geoms, meshes=meshes)


def robot_pose(s):
    """Map each visible robot geom ID to [x,y,z,qx,qy,qz,qw] in Three axes."""
    ids = _visual_ids(s)
    positions = s.data.geom_xpos[ids] @ _GAME.T
    rotations = (_GAME @ s.data.geom_xmat[ids].reshape(-1, 3, 3)).reshape(-1, 9)
    q = np.empty(4)
    result = {}
    for i, p, matrix in zip(ids, positions, rotations):
        mujoco.mju_mat2Quat(q, matrix)
        result[int(i)] = np.r_[p, q[1:], q[0]].tolist()
    return result
