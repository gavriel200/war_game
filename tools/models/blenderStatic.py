# Blender: exports static props (glTF/FBX) as triangles with their texture colour, as JSON.
#   blender -b --python tools/models/blenderStatic.py -- <out.json> <triangle budget per prop> <file> [<file> ...]
import bpy, sys, json, os
args = sys.argv[sys.argv.index('--') + 1:]
out, budget, files = args[0], int(args[1]), args[2:]
def conv(v): return [v[0], v[2], -v[1]]  # Blender Z-up to three Y-up, front -Y to +Z
def base_image(mat):
    if not (mat and mat.use_nodes): return None
    for n in mat.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image and not any(k in n.image.name.lower() for k in ('normal', 'orm', 'rough', 'metal')):
            return n.image
    return None
props = {}
for f in files:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if f.lower().endswith('.fbx'): bpy.ops.import_scene.fbx(filepath=f)
    else: bpy.ops.import_scene.gltf(filepath=f)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    total = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes)
    if total > budget:
        for o in meshes:
            mod = o.modifiers.new('budget', 'DECIMATE'); mod.ratio = budget / total
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    tris = []
    cache = {}
    for o in meshes:
        me = o.evaluated_get(deps).to_mesh(); me.calc_loop_triangles()
        uv = me.uv_layers.active.data if me.uv_layers.active else None
        for t in me.loop_triangles:
            mat = o.data.materials[t.material_index] if o.data.materials else None
            img = base_image(mat)
            col = None
            if img is not None and uv is not None:
                if img.name not in cache: cache[img.name] = (img.size[0], img.size[1], list(img.pixels))
                w, h, px = cache[img.name]
                cs = []
                for l in list(t.loops):
                    u, v = uv[l].uv
                    x = min(w - 1, max(0, int((u % 1) * w))); y = min(h - 1, max(0, int((v % 1) * h)))
                    i = (y * w + x) * 4; cs.append(px[i:i + 3])
                col = [sum(c[k] for c in cs) / len(cs) for k in range(3)]
            if col is None:
                bsdf = [n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'] if mat and mat.use_nodes else []
                lin = list(bsdf[0].inputs['Base Color'].default_value)[:3] if bsdf else [0.6, 0.6, 0.6]
                col = [c * 12.92 if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055 for c in lin]
            vs = []
            for vi in t.vertices: vs += conv(o.matrix_world @ me.vertices[vi].co)
            tris.append({'v': [round(x, 4) for x in vs], 'c': [round(x, 3) for x in col]})
    name = os.path.splitext(os.path.basename(f))[0]
    props[name] = tris
    print('PROP', name, len(tris))
json.dump(props, open(out, 'w'))
