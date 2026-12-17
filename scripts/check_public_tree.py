"""Check the tracked public repository boundary, not arbitrary workspace files."""
from pathlib import Path
import hashlib
import json
import math
import re
import struct
import subprocess
import sys

ROOT=Path(__file__).resolve().parents[1]
ALLOWED={'.github','.gitignore','LICENSE','README.md','README.zh-CN.md','docs','env_cfg','examples','pyproject.toml',
         'runtime','scripts','site','src','submissions','tests'}
PRIVATE_SUFFIXES={'.so','.jsc','.onnx','.pt','.ckpt','.safetensors','.hdf5','.zip','.glb','.gltf',
                  '.obj','.fbx','.blend','.usd','.usda','.usdc','.usdz','.stl','.dae','.mjb','.pyc'}
TOKEN=re.compile(rb'-----BEGIN (?:OPENSSH |RSA |EC )?PRIVATE KEY-----|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}')
# Pin the reviewed films and manuscript individually. No other MP4 gets a size exception.
HERO_SHA256={
    'site/assets/hero-motion/arc-robots-hero.mp4':'cc1614aaf9d82063f2ae2b6ff7b1d224affe5def5e33c963808866a77b626aa8',
    'site/assets/hero-motion/en/arc-robots-hero.mp4':'562eca72b3c99a2553eb86bdd58b78ba2b4878b0704773454ec23f6f4f9d8739',
}
PAPER_PATH='site/ARC-AGI-3D.pdf'
PAPER_SHA256='7a3361496f2c8c7fcb2c5059d2951299eb7d965796639ab9fbe055ffc161b6e1'
PREVIEW_ROOT=ROOT/'site/assets/scenes'
PREVIEW_FILES={f'site/assets/scenes/rf{i:02d}.glb' for i in range(1,13)}
PREVIEW_LIMIT=8*1024*1024
PREVIEW_SIZE_EXCEPTIONS={'rf01.glb':16*1024*1024,'rf03.glb':16*1024*1024,'rf06.glb':16*1024*1024,'rf10.glb':16*1024*1024}


def preview_limit(filename):
    return PREVIEW_SIZE_EXCEPTIONS.get(Path(filename).name,PREVIEW_LIMIT)


# Only visual extensions supported by the reviewed export path. New extensions
# need a boundary review; this deliberately does not accept arbitrary payloads.
VISUAL_EXTENSIONS={
    'EXT_mesh_gpu_instancing':{'attributes'},
    'KHR_materials_unlit':set(),
    'KHR_materials_transmission':{'transmissionFactor','transmissionTexture'},
    'KHR_materials_volume':{'thicknessFactor','thicknessTexture','attenuationDistance','attenuationColor'},
    'KHR_materials_ior':{'ior'},
    'KHR_materials_clearcoat':{'clearcoatFactor','clearcoatTexture','clearcoatRoughnessFactor','clearcoatRoughnessTexture','clearcoatNormalTexture'},
    'KHR_materials_emissive_strength':{'emissiveStrength'},
    'KHR_materials_specular':{'specularFactor','specularTexture','specularColorFactor','specularColorTexture'},
    'EXT_materials_bump':{'bumpFactor','bumpTexture'},
    'KHR_texture_transform':{'offset','rotation','scale','texCoord'},
    'EXT_texture_webp':{'source'},
    'EXT_meshopt_compression':{'buffer','byteOffset','byteLength','byteStride','count','mode','filter','fallback'},
}
DECLARATION_EXTENSIONS={'KHR_mesh_quantization'}


def require(condition,message):
    if not condition:raise ValueError(message)


def keys(value,allowed,label,required=()):
    require(isinstance(value,dict),label+': expected an object')
    require(set(value)<=set(allowed) and set(required)<=set(value),label+': unexpected or missing fields')


def unique_object(pairs):
    result={}
    for key,value in pairs:
        require(key not in result,'Duplicate JSON field: '+key)
        result[key]=value
    return result


def read_json(data):
    def invalid(value):raise ValueError('Non-finite JSON number: '+value)
    return json.loads(data,object_pairs_hook=unique_object,parse_constant=invalid)


def index(value,items,label):
    require(type(value) is int and 0<=value<len(items),label+': invalid index')
    return items[value]


def check_preview_glb(data,label):
    """Check the intentionally narrow static visual GLB profile, not physics."""
    checked_objects=set()
    def checked(value,allowed,location,required=()):
        keys(value,allowed,location,required);checked_objects.add(id(value))
    limit=preview_limit(label)
    require(28<=len(data)<=limit,f'{label}: preview must be at most {limit//(1024*1024)} MiB')
    require(struct.unpack_from('<4sII',data)==(b'glTF',2,len(data)),label+': invalid GLB 2 header')
    chunks=[];offset=12
    while offset<len(data):
        require(offset+8<=len(data),label+': truncated GLB chunk')
        length,kind=struct.unpack_from('<II',data,offset);offset+=8
        require(length%4==0 and offset+length<=len(data),label+': invalid GLB chunk length')
        chunks.append((kind,data[offset:offset+length]));offset+=length
    require([c[0] for c in chunks]==[0x4e4f534a,0x004e4942],label+': expected one JSON and one BIN chunk')
    doc=read_json(chunks[0][1].decode('utf8'));binary=chunks[1][1]
    checked(doc,{'asset','scene','scenes','nodes','meshes','materials','textures','images','samplers','accessors','bufferViews','buffers','extensionsUsed','extensionsRequired'},label,{'asset','scenes','nodes','meshes','buffers'})
    checked(doc['asset'],{'version','generator'},label+' asset',{'version'})
    require(doc['asset']['version']=='2.0',label+': unsupported asset version')
    if 'generator' in doc['asset']:
        require(bool(re.fullmatch(r'THREE\.GLTFExporter(?: r\d+)?|ARC visual preview',doc['asset']['generator'])),label+': unreviewed generator metadata')
    arrays=['scenes','nodes','meshes','materials','textures','images','samplers','accessors','bufferViews','buffers']
    for field in arrays:require(isinstance(doc.get(field,[]),list),label+': invalid '+field)
    require(all(doc[field] for field in ['scenes','nodes','meshes']),label+': empty visual scene')
    used=doc.get('extensionsUsed',[]);required=doc.get('extensionsRequired',[])
    require(isinstance(used,list) and all(isinstance(x,str) for x in used) and len(set(used))==len(used) and set(used)<=VISUAL_EXTENSIONS.keys()|DECLARATION_EXTENSIONS,label+': unreviewed extensions')
    require(isinstance(required,list) and all(isinstance(x,str) for x in required) and set(required)<=set(used),label+': invalid required extensions')
    require(set(used)&DECLARATION_EXTENSIONS<=set(required),label+': quantization must be a required extension')
    strings={'2.0','SCALAR','VEC2','VEC3','VEC4','MAT2','MAT3','MAT4','OPAQUE','MASK','BLEND','image/png','image/jpeg','image/webp','ATTRIBUTES','TRIANGLES','INDICES','NONE','OCTAHEDRAL','QUATERNION','EXPONENTIAL',*VISUAL_EXTENSIONS,*DECLARATION_EXTENSIONS}
    seen_extensions=set()
    def walk(value,location):
        if isinstance(value,dict):
            require(id(value) in checked_objects,label+': unreviewed object at '+location)
            require(not ({'extras','name','uri','animations','cameras','skins','skin','camera','weights','targets'}&value.keys()),label+': forbidden metadata or non-static content at '+location)
            if 'extensions' in value:
                ext=value['extensions'];checked(ext,VISUAL_EXTENSIONS,label+' extensions')
                for name,payload in ext.items():
                    require(name in VISUAL_EXTENSIONS,label+': unreviewed extension '+name)
                    checked(payload,VISUAL_EXTENSIONS[name],label+' '+name);seen_extensions.add(name)
            for key,item in value.items():
                if key!='generator':walk(item,location+'.'+key)
        elif isinstance(value,list):
            for item in value:walk(item,location)
        elif isinstance(value,str):require(value in strings,label+': non-visual string at '+location)
        elif type(value) is float:require(math.isfinite(value),label+': non-finite number')
        elif value is not None:require(type(value) in (int,bool),label+': invalid value')
    buffers=doc['buffers'];views=doc.get('bufferViews',[]);accessors=doc.get('accessors',[])
    require(len(buffers) in [1,2],label+': only BIN and an optional meshopt placeholder buffer are allowed')
    checked(buffers[0],{'byteLength'},label+' buffer',{'byteLength'})
    length=buffers[0]['byteLength']
    require(type(length) is int and 0<length<=len(binary)<=length+3,label+': invalid embedded buffer length')
    require(not any(binary[length:]),label+': nonzero BIN padding')
    if len(buffers)==2:
        checked(buffers[1],{'byteLength','extensions'},label+' meshopt placeholder',{'byteLength'})
        require('EXT_meshopt_compression' in required and type(buffers[1]['byteLength']) is int and buffers[1]['byteLength']>0,label+': invalid meshopt placeholder buffer')
        if 'extensions' in buffers[1]:
            require(buffers[1]['extensions']=={'EXT_meshopt_compression':{'fallback':True}},label+': invalid meshopt fallback marker')
    placeholder_used=False
    for view in views:
        checked(view,{'buffer','byteOffset','byteLength','byteStride','target','extensions'},label+' bufferView',{'buffer','byteLength'})
        start=view.get('byteOffset',0);size=view['byteLength']
        buffer=index(view['buffer'],buffers,label+' view buffer')
        require(type(start) is int and type(size) is int and start>=0 and size>0 and start+size<=buffer['byteLength'],label+': invalid bufferView')
        compression=view.get('extensions',{}).get('EXT_meshopt_compression')
        if view['buffer']==1:
            placeholder_used=True
            require(compression is not None,label+': placeholder has an uncompressed reference')
        if 'extensions' in view:checked(view['extensions'],{'EXT_meshopt_compression'},label+' bufferView extensions')
        if compression is not None:
            checked(compression,{'buffer','byteOffset','byteLength','byteStride','count','mode','filter'},label+' compressed view',{'buffer','byteLength','byteStride','count','mode'})
            offset=compression.get('byteOffset',0);encoded=compression['byteLength'];stride=compression['byteStride'];count=compression['count']
            mode=compression['mode'];filter=compression.get('filter','NONE')
            require(compression['buffer']==0 and all(type(x) is int for x in [offset,encoded,stride,count]) and offset>=0 and encoded>0 and offset+encoded<=length and stride>0 and count>0,label+': invalid compressed BIN range')
            require(size==stride*count and view.get('byteStride',stride)==stride,label+': compressed/decompressed layouts differ')
            require(mode in {'ATTRIBUTES','TRIANGLES','INDICES'} and filter in {'NONE','OCTAHEDRAL','QUATERNION','EXPONENTIAL'},label+': invalid meshopt encoding')
            require((mode=='ATTRIBUTES' and stride%4==0 and stride<=256) or (mode in {'TRIANGLES','INDICES'} and stride in [2,4] and filter=='NONE'),label+': invalid meshopt stride/filter')
            require(mode!='TRIANGLES' or count%3==0,label+': invalid triangle index count')
            require(filter!='OCTAHEDRAL' or stride in [4,8],label+': invalid octahedral filter')
            require(filter!='QUATERNION' or stride==8,label+': invalid quaternion filter')
            require(filter!='EXPONENTIAL' or stride%4==0,label+': invalid exponential filter')
    require(len(buffers)==1 or placeholder_used,label+': unused meshopt placeholder buffer')
    for accessor in accessors:
        checked(accessor,{'bufferView','byteOffset','componentType','normalized','count','type','min','max'},label+' accessor',{'bufferView','componentType','count','type'})
        index(accessor['bufferView'],views,label+' accessor bufferView')
        require(accessor['componentType'] in [5120,5121,5122,5123,5125,5126] and type(accessor['count']) is int and accessor['count']>0,label+': invalid accessor')
    for scene in doc['scenes']:
        checked(scene,{'nodes'},label+' scene',{'nodes'})
        for node in scene['nodes']:index(node,doc['nodes'],label+' scene node')
    if 'scene' in doc:index(doc['scene'],doc['scenes'],label+' default scene')
    for node in doc['nodes']:
        checked(node,{'mesh','children','matrix','translation','rotation','scale','extensions'},label+' node')
        if 'mesh' in node:index(node['mesh'],doc['meshes'],label+' node mesh')
        for child in node.get('children',[]):index(child,doc['nodes'],label+' child')
        instance_attributes=node.get('extensions',{}).get('EXT_mesh_gpu_instancing',{}).get('attributes',{})
        if instance_attributes:
            checked(instance_attributes,{'TRANSLATION','ROTATION','SCALE','_COLOR_0'},label+' instance attributes')
            require('mesh' in node,label+': instance attributes require a mesh')
        instance_counts=set()
        for semantic,accessor in instance_attributes.items():
            item=index(accessor,accessors,label+' instance accessor');instance_counts.add(item['count'])
            if semantic=='_COLOR_0':
                require(item['type'] in {'VEC3','VEC4'} and (item['componentType']==5126 or (item['componentType'] in [5121,5123] and item.get('normalized') is True)),label+': instance color must be float or normalized unsigned RGB/RGBA')
        require(len(instance_counts)<=1,label+': instance attribute counts differ')
    for mesh in doc['meshes']:
        checked(mesh,{'primitives'},label+' mesh',{'primitives'})
        require(isinstance(mesh['primitives'],list) and mesh['primitives'],label+': empty mesh')
        for primitive in mesh['primitives']:
            checked(primitive,{'attributes','indices','material','mode'},label+' primitive',{'attributes'})
            attributes=primitive['attributes'];checked(attributes,{'POSITION','NORMAL','TANGENT','TEXCOORD_0','TEXCOORD_1','COLOR_0'},label+' attributes',{'POSITION'})
            for value in attributes.values():index(value,accessors,label+' attribute accessor')
            if 'indices' in primitive:index(primitive['indices'],accessors,label+' indices')
            if 'material' in primitive:index(primitive['material'],doc.get('materials',[]),label+' material')
    for material in doc.get('materials',[]):
        checked(material,{'pbrMetallicRoughness','normalTexture','occlusionTexture','emissiveTexture','emissiveFactor','alphaMode','alphaCutoff','doubleSided','extensions'},label+' material')
        if 'pbrMetallicRoughness' in material:checked(material['pbrMetallicRoughness'],{'baseColorFactor','baseColorTexture','metallicFactor','roughnessFactor','metallicRoughnessTexture'},label+' PBR material')
        def texture_info(value):
            if not isinstance(value,dict):return
            for key,item in value.items():
                if key.endswith('Texture'):
                    checked(item,{'index','texCoord','scale','strength','extensions'},label+' texture info',{'index'})
                    index(item['index'],doc.get('textures',[]),label+' texture reference')
                texture_info(item)
        texture_info(material)
    for texture in doc.get('textures',[]):
        checked(texture,{'source','sampler','extensions'},label+' texture')
        webp=texture.get('extensions',{}).get('EXT_texture_webp')
        require('source' in texture or webp is not None,label+': texture has no image')
        if 'source' in texture:index(texture['source'],doc.get('images',[]),label+' image')
        if webp is not None:
            require(index(webp.get('source'),doc.get('images',[]),label+' WebP image').get('mimeType')=='image/webp',label+': WebP extension must reference a WebP image')
            require('source' in texture or 'EXT_texture_webp' in required,label+': WebP without a fallback must be required')
        if 'sampler' in texture:index(texture['sampler'],doc.get('samplers',[]),label+' sampler')
    for sampler in doc.get('samplers',[]):checked(sampler,{'magFilter','minFilter','wrapS','wrapT'},label+' sampler')
    for image in doc.get('images',[]):
        checked(image,{'bufferView','mimeType'},label+' image',{'bufferView','mimeType'})
        view=index(image['bufferView'],views,label+' embedded image');start=view.get('byteOffset',0)
        require(view['buffer']==0 and not view.get('extensions'),label+': image must use a direct embedded BIN view')
        content=binary[start:start+view['byteLength']]
        if image['mimeType']=='image/webp':
            require(len(content)>=20 and content[:4]==b'RIFF' and content[8:12]==b'WEBP' and struct.unpack_from('<I',content,4)[0]+8==len(content),label+': invalid embedded WebP')
            position=12;pixel_chunks=0
            while position<len(content):
                require(position+8<=len(content),label+': truncated WebP chunk')
                kind=content[position:position+4];size=struct.unpack_from('<I',content,position+4)[0];position+=8
                require(kind in {b'VP8 ',b'VP8L',b'VP8X',b'ALPH'} and position+size<=len(content),label+': non-static or metadata WebP chunk')
                pixel_chunks+=kind in {b'VP8 ',b'VP8L'};position+=size+(size%2)
            require(position==len(content) and pixel_chunks==1,label+': invalid static WebP image')
        else:
            require((image['mimeType']=='image/png' and content.startswith(b'\x89PNG\r\n\x1a\n')) or (image['mimeType']=='image/jpeg' and content.startswith(b'\xff\xd8\xff')),label+': invalid embedded visual image')
    walk(doc,'$')
    require(seen_extensions==set(used)-DECLARATION_EXTENSIONS,label+': extension declarations differ from payloads')
    return doc


def check_scene_previews(root=PREVIEW_ROOT):
    require(root.is_dir() and not root.is_symlink(),'Missing regular scene preview directory')
    expected={f'rf{i:02d}.glb' for i in range(1,13)}|{'scene-manifest.json'}
    require({p.name for p in root.iterdir()}==expected,'Scene directory must contain exactly twelve preview GLBs and scene-manifest.json')
    manifest_path=root/'scene-manifest.json'
    require(manifest_path.is_file() and not manifest_path.is_symlink(),'Invalid scene manifest file')
    manifest=read_json(manifest_path.read_text())
    keys(manifest,{'schema','scope','previews'},'scene manifest',{'schema','scope','previews'})
    require(manifest['schema']=='arc-scene-preview-v1','Invalid scene preview schema')
    require(isinstance(manifest['scope'],str) and 0<len(manifest['scope'])<=300,'Missing scene preview scope')
    require(isinstance(manifest['previews'],list) and len(manifest['previews'])==12,'Scene previews must cover all twelve scenes')
    for number,item in enumerate(manifest['previews'],1):
        keys(item,{'scene','file','sha256','bytes'},'scene preview',{'scene','file','sha256','bytes'})
        require(item['scene']==f'RF{number:02d}' and item['file']==f'rf{number:02d}.glb','Scene previews must follow RF01–RF12 order and exact filenames')
        require(isinstance(item['sha256'],str) and bool(re.fullmatch('[0-9a-f]{64}',item['sha256'])),'Invalid scene preview hash')
        require(type(item['bytes']) is int and 0<item['bytes']<=preview_limit(item['file']),'Invalid scene preview size')
        file=root/item['file'];require(file.is_file() and not file.is_symlink(),item['file']+': not a regular file')
        require(file.stat().st_size==item['bytes'],item['file']+': file size differs from manifest')
        data=file.read_bytes()
        require(len(data)==item['bytes'] and hashlib.sha256(data).hexdigest()==item['sha256'],item['file']+': manifest size/hash mismatch')
        require(not TOKEN.search(data),item['file']+': potential credential')
        check_preview_glb(data,item['file'])
    return len(manifest['previews'])


def main():
    if len(sys.argv)==3 and sys.argv[1]=='--scene-preview-candidate':
        file=Path(sys.argv[2]);require(file.is_file() and not file.is_symlink() and file.suffix=='.glb','Candidate must be a regular GLB file')
        limit=preview_limit(file.name)
        require(file.stat().st_size<=limit,f'Candidate exceeds the {limit//(1024*1024)} MiB preview limit for {file.name}')
        data=file.read_bytes();require(not TOKEN.search(data),'Candidate contains a potential credential')
        check_preview_glb(data,file.name)
        print(f'Candidate visual GLB checked: {file.name}, {len(data)} bytes, SHA-256 {hashlib.sha256(data).hexdigest()}. No twelve-scene or publication approval.')
        return
    if sys.argv[1:]==['--scene-previews-only']:
        print(f'Scene previews checked: {check_scene_previews()} visual GLBs, embedded resources, verified hashes.')
        return
    require(not sys.argv[1:],'Unknown argument')
    paths=subprocess.check_output(['git','ls-files','-z'],cwd=ROOT).decode().split('\0')
    failures=[];count=0
    for name in filter(None,paths):
        path=ROOT/name;relative=Path(name)
        if relative.parts[0] not in ALLOWED:failures.append(name+': outside public allowlist')
        if path.is_symlink():failures.append(name+': symlink');continue
        preview=name in PREVIEW_FILES
        if (path.suffix.lower() in PRIVATE_SUFFIXES and not preview) or any(p.startswith('.env') for p in relative.parts):
            failures.append(name+': runtime/data/credential artifact')
        if not path.is_file():failures.append(name+': tracked file missing');continue
        data=path.read_bytes();count+=1
        if name==PAPER_PATH:
            if hashlib.sha256(data).hexdigest()!=PAPER_SHA256:failures.append(name+': unexpected paper revision')
        elif name in HERO_SHA256:
            if len(data)>26*1024*1024 or hashlib.sha256(data).hexdigest()!=HERO_SHA256[name]:
                failures.append(name+': unexpected homepage film')
        elif len(data)>(preview_limit(name) if preview else 3*1024*1024):failures.append(name+': large artifact belongs in release storage')
        if TOKEN.search(data):failures.append(name+': potential credential')
    if PREVIEW_ROOT.exists():
        try:check_scene_previews()
        except (ValueError,TypeError,KeyError,struct.error) as error:failures.append('Scene preview boundary: '+str(error))
    if failures:raise SystemExit('\n'.join(failures))
    print(f'Public boundary checked: {count} tracked files.')


if __name__=='__main__':main()
