// What the engine asks of the graphics card so that Safari does not keep everything twice (frugal in src/engine/util.js), against a card that only takes notes.
import assert from 'node:assert/strict'
import {frugal} from '../src/engine/util.js'
const card=(first=true)=>{const did=[],note=n=>(...a)=>did.push([n,...a.map(v=>ArrayBuffer.isView(v)?[...v]:v)]);let bound={},filter=9987,at=0
 const gl={ELEMENT_ARRAY_BUFFER:1,ARRAY_BUFFER:2,TEXTURE_2D:3,TEXTURE_CUBE_MAP:4,TEXTURE_2D_ARRAY:5,TEXTURE_3D:6,TEXTURE_CUBE_MAP_POSITIVE_X:10,TEXTURE_CUBE_MAP_NEGATIVE_Z:15,TEXTURE_BINDING_2D:23,TEXTURE_BINDING_CUBE_MAP:24,TEXTURE_BINDING_2D_ARRAY:25,TEXTURE_BINDING_3D:26,TEXTURE_MIN_FILTER:30,NEAREST:9728,LINEAR:9729,
  getExtension:n=>first&&n==='WEBGL_provoking_vertex'?{FIRST_VERTEX_CONVENTION_WEBGL:77,provokingVertexWEBGL:note('first')}:null,getParameter:b=>bound[b],getTexParameter:()=>filter}
 for(const n of ['bufferData','bufferSubData','texImage2D','texImage3D','texStorage2D','texStorage3D'])gl[n]=note(n)
 frugal(gl);return {gl,did,fresh:(f=9987)=>{filter=f;at++;bound={23:{at},24:{at},25:{at},26:{at}};did.length=0}}}
{const {gl,did}=card(),list=new Uint16Array([0,1,2,3,4,5]);assert.deepEqual(did.shift(),['first',77])
 gl.bufferData(1,list,8);assert.deepEqual(did.pop().slice(2),[[2,0,1,5,3,4],8,0,6]);assert.deepEqual([...list],[0,1,2,3,4,5],'the list itself stays as it is')
 gl.bufferSubData(1,6,list,3,3);const [,to,where,o,from,n]=did.pop();assert.deepEqual([to,where,o.slice(from,from+n)],[1,6,[5,3,4]])
 gl.bufferData(2,new Float32Array([1,2,3]),8);assert.deepEqual(did.pop(),['bufferData',2,[1,2,3],8],'corners are not touched')
 gl.bufferData(1,new Uint32Array([7,8,9]),8);assert.deepEqual(did.pop()[2],[9,7,8])}
{const {gl,did}=card(false);assert.equal(did.length,0);gl.bufferData(1,new Uint16Array([0,1,2]),8);assert.deepEqual(did.pop(),['bufferData',1,[0,1,2],8],'without the switch the last corner still counts')}
{const {gl,did,fresh}=card();fresh();gl.texImage3D(5,0,99,1024,1024,24,0,1,2,null);assert.deepEqual(did,[['texStorage3D',5,11,99,1024,1024,24]]);gl.texImage3D(5,1,99,512,512,24,0,1,2,null);assert.equal(did.length,1,'its smaller levels are there already')
 fresh(9729);gl.texImage2D(3,0,99,640,360,0,1,2,null);assert.deepEqual(did,[['texStorage2D',3,1,99,640,360]])
 fresh();for(let f=10;f<16;f++)gl.texImage2D(f,0,99,256,256,0,1,2,null);assert.deepEqual(did,[['texStorage2D',4,9,99,256,256]],'six sides, one texture')
 fresh();gl.texImage2D(3,0,99,2,1,0,1,2,new Uint8Array(8));assert.equal(did[0][0],'texImage2D','a picture is sent as before')
 fresh();gl.texImage2D(3,0,99,1,2,{});assert.equal(did[0][0],'texImage2D')}
// A lost card says null when it is asked which texture is bound: the call has to reach it unchanged and must not throw.
{const {gl,did}=card();gl.getParameter=()=>null;did.length=0;gl.texImage2D(3,0,99,8,8,0,1,2,null);gl.texImage3D(5,0,99,8,8,2,0,1,2,null);assert.deepEqual(did,[['texImage2D',3,0,99,8,8,0,1,2,null],['texImage3D',5,0,99,8,8,2,0,1,2,null]])}
console.log('frugal: passed')
