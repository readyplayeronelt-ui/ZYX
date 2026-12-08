import { build } from 'esbuild';
import { readFile, open, rename, copyFile } from 'node:fs/promises';

const common={bundle:true,format:'iife',target:['es2020'],minify:true,legalComments:'eof'};
await Promise.all([
  build({...common,entryPoints:['src/tree-scene.js'],globalName:'TreeEngine',outfile:'dist/tree.js'}),
  build({...common,entryPoints:['src/sky-scene.js'],outfile:'dist/sky.js'})
]);
let html=await readFile('dist/index.html','utf8');
const escapeScript=s=>s.replace(/<\/script/gi,'<\\/script');
for(const style of ['styles','hanabi']){
  const css=await readFile('dist/'+style+'.css','utf8');
  html=html.replace('<link rel="stylesheet" href="'+style+'.css">',()=>'<style>'+css+'</style>');
}
const friends=await readFile('dist/assets/wizard-friends.svg');
html=html.replace('src="assets/wizard-friends.svg"',()=>'src="data:image/svg+xml;base64,'+friends.toString('base64')+'"');
let settings=await readFile('dist/settings.js','utf8');
for(const file of ['hedwigs-theme.mp3','first-love.mp3','another-day-of-sun.mp3']){
  const bytes=await readFile('dist/assets/'+file);
  settings=settings.replace('assets/'+file,()=>'data:audio/mpeg;base64,'+bytes.toString('base64'));
}
const {clips}=JSON.parse(await readFile('dist/assets/hanabi/score.json','utf8'));
clips.push(JSON.parse(await readFile('src/finale.json','utf8')));
clips.push(JSON.parse(await readFile('src/ensemble-score.json','utf8')));
const motionSlot='<!--WINTER_MOTION_PACKETS-->';
html=html.replace('<script src="settings.js"></script>',()=>'<template id="winter-motion">'+motionSlot+'</template>\n<script id="winter-config">'+escapeScript(settings)+'\nwindow.__WINTER_INLINE__=true;</script>');
for(const file of ['sky.js','tree.js','app.js']){
  const script=await readFile('dist/'+file,'utf8');
  html=html.replace('<script src="'+file+'"></script>',()=>'<script id="winter-'+file.replace('.js','')+'">'+escapeScript(script)+'</script>');
}
const licenseNames=['grand','procedural','simulator','three','fflate'];
const notices=await Promise.all(licenseNames.map(n=>readFile('dist/assets/licenses/'+n+'.txt','utf8')));
html=html.replace('</head>',()=>'<!--\n'+notices.join('\n\n').replace(/-->/g,'-- >')+'\n-->\n</head>');
const [head,tail]=html.split(motionSlot);
if(tail===undefined)throw Error('Missing offline data container');
const output='dist/standalone.html.tmp',handle=await open(output,'w');
try{
  await handle.writeFile(head);
  for(const clip of clips)for(const suffix of ['.hnb.gz','.light.gz','.detail.gz','.branches.gz','.curves.gz']){
    const name=(clip.assetKey??clip.key)+suffix,packet=await readFile('dist/assets/hanabi/'+name);
    await handle.writeFile('<script type="application/octet-stream" data-file="'+name+'">');
    await handle.writeFile(packet.toString('base64'));
    await handle.writeFile('</script>\n');
  }
  await handle.writeFile(tail);
}finally{await handle.close();}
await rename(output,'dist/standalone.html');
await copyFile('dist/standalone.html','双击打开.html');
console.log('Built three scenes with embedded motion, fine ribbons, luminous smoke and fork paths.');

