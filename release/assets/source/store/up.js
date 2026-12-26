const tf=require('@tensorflow/tfjs'),wasm=require('@tensorflow/tfjs-backend-wasm'),fs=require('fs'),path=require('path');
class MultiplyBeta extends tf.layers.Layer{call(i){return tf.mul(Array.isArray(i)?i[0]:i,0.2)}static get className(){return'MultiplyBeta'}}
class PixelShuffle3x extends tf.layers.Layer{computeOutputShape(s){return[s[0],null,null,3]}call(i){return tf.depthToSpace(Array.isArray(i)?i[0]:i,3,'NHWC')}static get className(){return'PixelShuffle3x'}}
tf.serialization.registerClass(MultiplyBeta);tf.serialization.registerClass(PixelShuffle3x);
(async()=>{
 wasm.setWasmPaths(path.dirname(require.resolve('@tensorflow/tfjs-backend-wasm'))+'/');wasm.setThreadsCount(2);
 await tf.setBackend('wasm');await tf.ready();
 const d='node_modules/@upscalerjs/esrgan-thick/models/x3/',j=JSON.parse(fs.readFileSync(d+'model.json'));
 const b=Buffer.concat(j.weightsManifest.flatMap(m=>m.paths).map(p=>fs.readFileSync(d+p)));
 const m=await tf.loadLayersModel(tf.io.fromMemory({modelTopology:j.modelTopology,weightSpecs:j.weightsManifest.flatMap(x=>x.weights),weightData:b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}));
 const S=350,T=100,P=10,Z=3;
 for(const n of process.argv.slice(2)){const t0=Date.now();
  const src=tf.tensor(new Uint8Array(fs.readFileSync(`raw/${n}.rgb`)),[1,S,S,3],'float32').div(255);
  const out=Buffer.alloc(S*Z*S*Z*3);
  for(let y=0;y<S;y+=T)for(let x=0;x<S;x+=T){
   const y0=Math.max(0,y-P),x0=Math.max(0,x-P),y1=Math.min(S,y+T+P),x1=Math.min(S,x+T+P),h=Math.min(T,S-y),w=Math.min(T,S-x);
   const r=tf.tidy(()=>m.predict(src.slice([0,y0,x0,0],[1,y1-y0,x1-x0,3])).clipByValue(0,1).mul(255).round());
   const a=await r.data(),W=(x1-x0)*Z;r.dispose();
   for(let v=0;v<h*Z;v++)for(let u=0;u<w*Z;u++)for(let c=0;c<3;c++)out[((y*Z+v)*S*Z+x*Z+u)*3+c]=a[((v+(y-y0)*Z)*W+u+(x-x0)*Z)*3+c];
  }
  src.dispose();fs.writeFileSync(`raw/${n}.x3`,out);console.log(n,(Date.now()-t0)/1000);
 }})();
