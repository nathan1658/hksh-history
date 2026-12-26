// The film's sound (src/film/sound.js) against a browser that loses a suspend: closed means asleep, whatever the browser reports afterwards.
import assert from 'node:assert/strict'
const knob=()=>({value:0,setTargetAtTime(){}}),node=()=>({gain:knob(),connect(n){return n}})
class Card{state='suspended';currentTime=0;sampleRate=8000;asked=[]
 createGain(){return node()}createMediaElementSource(){return node()}createBuffer(c,n){return {getChannelData:()=>new Float32Array(n)}}
 async resume(){this.asked.push('resume')}async suspend(){this.asked.push('suspend')}says(s){this.state=s;this.onstatechange?.()}}
const {Sound}=await import('../src/film/sound.js')
globalThis.window={AudioContext:Card};globalThis.document={createElement:()=>({canPlayType:()=>'probably'})};globalThis.fetch=async()=>({ok:false})
globalThis.Audio=class{currentTime=0;paused=true;async play(){}pause(){}}
const s=new Sound();s.open();const c=s.ctx
c.says('running');assert.deepEqual(c.asked,['resume'],'left alone while the film is open')
s.close();c.says('suspended');assert.deepEqual(c.asked.splice(0),['resume','suspend'])
c.says('running');assert.deepEqual(c.asked.splice(0),['suspend'],'put to sleep again once the film is closed')
s.open();c.says('running');assert.deepEqual(c.asked,['resume'],'and awake for the next opening')
console.log('sound: passed')
