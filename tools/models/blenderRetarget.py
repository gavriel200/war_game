# Blender: retargets a humanoid animation library (Quaternius Universal Animation Library, CC0)
# onto our 16-joint rig (render/models/humanRig.ts) and writes the clips as JSON.
#   blender -b --python tools/models/blenderRetarget.py -- <library.glb> <out.json> [fps] [Action ...]
# For each joint: the source bone's world rotation change from its rest pose (delta); limbs also
# turn our rest direction (arms hang, legs stand) onto the source's rest direction (B), so
# worldTarget = delta * B; stored as local quaternions under our hierarchy, in three.js axes.
import bpy, sys, json
from mathutils import Quaternion, Vector, Matrix
args = sys.argv[sys.argv.index('--') + 1:]
src, out = args[0], args[1]
fps = float(args[2]) if len(args) > 2 else 20.0
wanted = set(args[3:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
names = {b.name for b in arm.data.bones}
def pick(*cands):
    for c in cands:
        if c in names: return c
    raise SystemExit('no bone among ' + ', '.join(cands))
# Our joint -> (source bone, parent joint, our rest direction in Blender axes or None for a frame-only joint).
DOWN = Vector((0, 0, -1)); UP = Vector((0, 0, 1)); FWD = Vector((0, -1, 0))
def side(l, r):
    # Our "l" joints stand at -x: map by where the source bone stands.
    bl = arm.data.bones[l]
    return (l, r) if (arm.matrix_world @ bl.head_local).x < 0 else (r, l)
UA = side(pick('DEF-upper_arm.L', 'upperarm_l'), pick('DEF-upper_arm.R', 'upperarm_r'))
FA = side(pick('DEF-forearm.L', 'lowerarm_l'), pick('DEF-forearm.R', 'lowerarm_r'))
HA = side(pick('DEF-hand.L', 'hand_l'), pick('DEF-hand.R', 'hand_r'))
TH = side(pick('DEF-thigh.L', 'thigh_l'), pick('DEF-thigh.R', 'thigh_r'))
SH = side(pick('DEF-shin.L', 'calf_l'), pick('DEF-shin.R', 'calf_r'))
FO = side(pick('DEF-foot.L', 'foot_l'), pick('DEF-foot.R', 'foot_r'))
J = [
    ('hips', pick('DEF-hips', 'pelvis'), None, None),
    ('torso', pick('DEF-spine.001', 'spine_01'), 'hips', None),
    ('chest', pick('DEF-spine.003', 'spine_03'), 'torso', None),
    ('neck', pick('DEF-head', 'Head'), 'chest', None),
    ('lShoulder', UA[0], 'chest', DOWN), ('lElbow', FA[0], 'lShoulder', DOWN), ('lHand', HA[0], 'lElbow', DOWN),
    ('rShoulder', UA[1], 'chest', DOWN), ('rElbow', FA[1], 'rShoulder', DOWN), ('rHand', HA[1], 'rElbow', DOWN),
    ('lHip', TH[0], 'hips', DOWN), ('lKnee', SH[0], 'lHip', DOWN), ('lAnkle', FO[0], 'lKnee', FWD),
    ('rHip', TH[1], 'hips', DOWN), ('rKnee', SH[1], 'rHip', DOWN), ('rAnkle', FO[1], 'rKnee', FWD),
]
mw = arm.matrix_world.to_quaternion()
def basis(d, ref):
    # Columns: the bone direction, the reference made square to it, and their cross.
    d = d.normalized()
    f = (ref - d * ref.dot(d)).normalized()
    return Matrix((d, f, d.cross(f))).transposed()
rest = {}
B = {}
for joint, bone, parent, ours in J:
    b = arm.data.bones[bone]
    rq = mw @ b.matrix_local.to_quaternion()
    rest[joint] = rq
    if ours is None:
        B[joint] = Quaternion()
    else:
        # Full frame, not just direction: our bone direction and a reference across it (forward
        # for arms and legs, up for feet) onto the source's, so the twist (palms, tool grip) matches.
        d = (arm.matrix_world @ b.tail_local - arm.matrix_world @ b.head_local).normalized()
        ref = UP if ours == FWD else FWD
        B[joint] = (basis(d, ref) @ basis(ours, ref).inverted()).to_quaternion()
hipsBone = arm.data.bones[J[0][1]]
restHipZ = (arm.matrix_world @ hipsBone.head_local).z
def to_three(q):  # Blender (x, y, z) -> three (x, z, -y)
    return [round(q.x, 5), round(q.z, 5), round(-q.y, 5), round(q.w, 5)]
clips = {}
ad = arm.animation_data or arm.animation_data_create()
scene = bpy.context.scene
for act in bpy.data.actions:
    if wanted and act.name not in wanted: continue
    ad.action = act
    if hasattr(ad, 'action_slot') and len(getattr(act, 'slots', [])) > 0:
        ad.action_slot = act.slots[0]
    f0, f1 = act.frame_range
    src_fps = scene.render.fps / scene.render.fps_base
    step = src_fps / fps
    frames = []
    t = f0
    while t <= f1 + 1e-6:
        scene.frame_set(int(t), subframe=t - int(t))
        world = {}
        for joint, bone, parent, ours in J:
            pb = arm.pose.bones[bone]
            pq = mw @ pb.matrix.to_quaternion()
            delta = pq @ rest[joint].inverted()
            world[joint] = delta @ B[joint]
        local = []
        for joint, bone, parent, ours in J:
            q = world[joint] if parent is None else world[parent].inverted() @ world[joint]
            local += to_three(q)
        hz = (arm.matrix_world @ arm.pose.bones[J[0][1]].head).z - restHipZ
        frames.append({'q': local, 'lift': round(hz, 4)})
        t += step
    clips[act.name] = {'frames': frames}
    print('CLIP', act.name, len(frames))
json.dump({'fps': fps, 'joints': [j[0] for j in J], 'restHip': restHipZ, 'clips': clips}, open(out, 'w'))
print('DONE', len(clips))
