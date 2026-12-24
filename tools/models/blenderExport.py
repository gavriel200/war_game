# Blender: exports a rigged character's rest-pose triangles with texture colour and driving bone, as JSON.
import bpy, sys, json, os
args = sys.argv[sys.argv.index('--') + 1:]
src, texdir, out = args[0], args[1], args[2]
# Optional triangle budget for the whole character (decimated evenly over its meshes).
budget = int(args[3]) if len(args) > 3 else 0
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=src)
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
arm.data.pose_position = 'REST'
bpy.context.view_layer.update()
def conv(v):  # Blender Z-up to three Y-up, front -Y to +Z
    return [v[0], v[2], -v[1]]
bones = {}
for b in arm.data.bones:
    bones[b.name] = {'head': conv(arm.matrix_world @ b.head_local), 'tail': conv(arm.matrix_world @ b.tail_local), 'parent': b.parent.name if b.parent else None}
images = {}
def image_for(mat):
    if mat is None: return None
    if mat.name in images: return images[mat.name]
    img = None
    for f in os.listdir(texdir):
        stem = os.path.splitext(f)[0].lower()
        if stem == mat.name.lower() or stem.startswith(mat.name.lower().split('_')[0]) and 'texture' in stem:
            img = bpy.data.images.load(os.path.join(texdir, f)); break
    if img is not None:
        img = (img.size[0], img.size[1], list(img.pixels))
    images[mat.name] = img
    return img
def sample(img, u, v):
    w, h, px = img
    x = min(w - 1, max(0, int((u % 1.0) * w))); y = min(h - 1, max(0, int((v % 1.0) * h)))
    i = (y * w + x) * 4
    return px[i:i + 3]
if budget:
    total = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH')
    ratio = min(1.0, budget / max(1, total))
    if ratio < 1.0:
        for o in bpy.context.scene.objects:
            if o.type == 'MESH':
                mod = o.modifiers.new('budget', 'DECIMATE')
                mod.ratio = ratio
        bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()
tris = []
for o in bpy.context.scene.objects:
    if o.type != 'MESH': continue
    ev = o.evaluated_get(deps)
    me = ev.to_mesh()
    me.calc_loop_triangles()
    uv = me.uv_layers.active.data if me.uv_layers.active else None
    groups = {g.index: g.name for g in o.vertex_groups}
    fixed = o.parent_bone if o.parent_type == 'BONE' else None
    for t in me.loop_triangles:
        mat = o.data.materials[t.material_index] if o.data.materials else None
        img = image_for(mat)
        if img and uv:
            cs = [sample(img, *uv[l].uv) for l in t.loops]
            cu = sum(uv[l].uv[0] for l in t.loops) / 3; cv = sum(uv[l].uv[1] for l in t.loops) / 3
            cs.append(sample(img, cu, cv)); cs.append(sample(img, cu, cv))
            col = [sum(c[k] for c in cs) / len(cs) for k in range(3)]
        else:
            bsdf = [n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'] if mat and mat.use_nodes else []
            lin = list(bsdf[0].inputs['Base Color'].default_value)[:3] if bsdf else [0.7, 0.7, 0.7]
            # Material colours are linear: to screen colours, as texture pixels and our palette are.
            col = [c * 12.92 if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055 for c in lin]
        # The bone that moves the triangle most.
        weight = {}
        for vi in t.vertices:
            for g in me.vertices[vi].groups:
                n = groups.get(g.group)
                if n in bones: weight[n] = weight.get(n, 0) + g.weight
        bone = max(weight, key=weight.get) if weight else (fixed or o.name)
        vs = []
        ws = []
        for vi in t.vertices:
            vs += conv(o.matrix_world @ me.vertices[vi].co)
            # Up to four bones per vertex with their weights (a prop on a bone: that bone, fully).
            w = sorted(((groups.get(g.group), g.weight) for g in me.vertices[vi].groups if groups.get(g.group) in bones and g.weight > 0.01), key=lambda x: -x[1])[:4]
            ws.append([[n, round(x, 3)] for n, x in w] if w else [[bone, 1.0]])
        tris.append({'b': bone, 'v': [round(x, 5) for x in vs], 'w': ws, 'c': [round(x, 4) for x in col], 'o': o.name, 'm': mat.name if mat else ''})
    ev.to_mesh_clear()
json.dump({'bones': bones, 'tris': tris}, open(out, 'w'))
print('EXPORTED', len(tris), 'tris', len(bones), 'bones', 'images', {k: (v[0], v[1]) if v else None for k, v in images.items()})
