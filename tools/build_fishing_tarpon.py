"""Build an original volume-body/fin-plane GLB using an unchanged generated PNG."""
import hashlib
import json
import math
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[1]


def main():
    image_path = ROOT / 'assets/images/fishing/tarpon-texture.png'
    image = image_path.read_bytes()
    width, height = struct.unpack_from('>II', image, 16)
    world_height = 2.5 * height / width
    # Image-coordinate body volume; dorsal, anal and caudal silhouettes remain
    # thin fins. The dedicated tarpon texture is never renamed from another fish.
    profile = [(.075,.48,.002,.002),(.12,.48,.065,.022),(.22,.49,.13,.06),
               (.37,.52,.21,.10),(.56,.535,.265,.125),(.72,.55,.25,.11),
               (.84,.56,.205,.085),(.92,.55,.145,.05),(.97,.50,.07,.025),(.992,.455,.005,.003)]

    def interpolate(u):
        for a, b in zip(profile, profile[1:]):
            if u <= b[0]:
                t = (u-a[0])/(b[0]-a[0])
                return [a[i]*(1-t)+b[i]*t for i in [1,2,3]]
        return list(profile[-1][1:])

    primitives = []
    vertices, uv, indices = [], [], []
    columns, sides = 180, 48
    for i in range(columns+1):
        u = profile[0][0] + (profile[-1][0]-profile[0][0])*i/columns
        cy, ry, rz = interpolate(u)
        for j in range(sides+1):
            angle = 2*math.pi*j/sides
            v = cy+ry*math.cos(angle)
            vertices.extend([(u-.5)*2.5, (.5-v)*world_height, rz*math.sin(angle)*world_height])
            uv.extend([u,v])
            if i < columns and j < sides:
                a = i*(sides+1)+j
                indices.extend([a,a+sides+1,a+1,a+1,a+sides+1,a+sides+2])
    primitives.append((vertices,uv,indices))
    vertices, uv, indices = [], [], []
    nx, ny = 128, 48
    for j in range(ny+1):
        for i in range(nx+1):
            u,v = i/nx,j/ny
            vertices.extend([(u-.5)*2.5,(.5-v)*world_height,0])
            uv.extend([u,v])
            if i<nx and j<ny:
                a=j*(nx+1)+i
                indices.extend([a,a+1,a+nx+1,a+1,a+nx+2,a+nx+1])
    primitives.append((vertices,uv,indices))
    chunks, views, accessors = [], [], []
    offset = 0

    def add(data):
        nonlocal offset
        result = len(views)
        views.append({'buffer':0,'byteOffset':offset,'byteLength':len(data)})
        chunks.append(data); offset += len(data)
        padding = -offset % 4
        chunks.append(bytes(padding)); offset += padding
        return result

    def accessor(data, kind, size):
        index = len(accessors)
        packed = struct.pack('<' + ('I' if kind == 5125 else 'f')*len(data), *data)
        row = {'bufferView':add(packed),'componentType':kind,'count':len(data)//size,
               'type':{1:'SCALAR',2:'VEC2',3:'VEC3'}[size]}
        if size == 3:
            row.update(min=[min(data[i::3]) for i in range(3)],max=[max(data[i::3]) for i in range(3)])
        accessors.append(row)
        return index

    meshes = []
    for positions, texcoord, faces in primitives:
        normals = [0.0]*len(positions)
        for k in range(0,len(faces),3):
            a,b,c = [faces[k+i]*3 for i in range(3)]
            ab=[positions[b+i]-positions[a+i] for i in range(3)]
            ac=[positions[c+i]-positions[a+i] for i in range(3)]
            cross=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]]
            for index in [a,b,c]:
                for i in range(3): normals[index+i] += cross[i]
        for k in range(0,len(normals),3):
            length=math.sqrt(sum(x*x for x in normals[k:k+3])) or 1
            normals[k:k+3]=[x/length for x in normals[k:k+3]]
        meshes.append({'attributes':{'POSITION':accessor(positions,5126,3),'NORMAL':accessor(normals,5126,3),
                                     'TEXCOORD_0':accessor(texcoord,5126,2)},'indices':accessor(faces,5125,1),'material':0})
    image_view=add(image)
    document={'asset':{'version':'2.0','generator':'Lakeside original tarpon volume mesh + generated texture'},
              'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0}], 'meshes':[{'primitives':meshes}],
              'materials':[{'doubleSided':True,'alphaMode':'MASK','alphaCutoff':.3,
                            'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':.12,'roughnessFactor':.35}}],
              'images':[{'bufferView':image_view,'mimeType':'image/png'}],'textures':[{'source':0}],
              'accessors':accessors,'bufferViews':views,'buffers':[{'byteLength':offset}]}
    text=json.dumps(document,separators=(',',':')).encode();text+=b' '*(-len(text)%4)
    binary=b''.join(chunks)
    output=struct.pack('<III',0x46546c67,2,28+len(text)+len(binary))+struct.pack('<II',len(text),0x4e4f534a)+text+struct.pack('<II',len(binary),0x004e4942)+binary
    target=ROOT/'assets/models/fish/megalops_atlanticus.glb';target.write_bytes(output)
    provenance={'id':'megalops_atlanticus','scientific':'Megalops atlanticus','common':'Atlantic tarpon','water':'salt',
                'license':'Project original mesh; OpenAI generated texture','file_name':'megalops_atlanticus.glb',
                'authors':'Lakeside project','method':'Programmed volume body with thin alpha-tested fin planes; generated PNG embedded unchanged',
                'anatomy_reference':'https://myfwc.com/research/saltwater/tarpon/information/jaw-anatomy/',
                'limitations':'Approximate game model, not a scan or photograph; symmetric side texture and simplified mouth/fin anatomy',
                'sha256':hashlib.sha256(output).hexdigest(),'triangles':sum(len(p[2])//3 for p in primitives)}
    sources=ROOT/'assets/models/fish/sources.json';data=json.loads(sources.read_text(encoding='utf-8'))
    data['models']=[row for row in data['models'] if row['id']!=provenance['id']]+[provenance]
    data['license']='Mixed: imported models CC0-1.0; original tarpon mesh and generated texture as recorded per model'
    sources.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(provenance))


if __name__ == '__main__':
    main()
