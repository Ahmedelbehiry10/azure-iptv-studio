/** Reads a sentence aloud with a voice that Windows already has. Nothing leaves this computer and nothing is billed. */
import {spawn} from 'node:child_process';
import {MEN} from './assistant-chat.mjs';
const SCRIPT=`$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$null=[Windows.Storage.Streams.DataReader,Windows.Storage.Streams,ContentType=WindowsRuntime]
$task=([System.WindowsRuntimeSystemExtensions].GetMethods()|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'})[0]
$make=$task.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
$s=New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$all=[Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices
while($null -ne ($line=[Console]::In.ReadLine())){
 try{
  $lang,$want,$text=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($line)).Split([char]10,3)
  $own=@($all|?{$_.Language -like "$lang*"})
  $v=$own|?{"$($_.Gender)" -eq $want}|select -First 1
  if($null -eq $v){$v=$own|select -First 1}
  if($null -eq $v){[Console]::Out.WriteLine('!voice');continue}
  $s.Voice=$v;$t=$make.Invoke($null,@($s.SynthesizeTextToStreamAsync($text)));$t.Wait();$st=$t.Result
  $io=[System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($st.GetInputStreamAt(0));$m=New-Object IO.MemoryStream;$io.CopyTo($m)
  [Console]::Out.WriteLine([Convert]::ToBase64String($m.ToArray()))
 }catch{[Console]::Out.WriteLine('!failed')}
}`;
export function windowsVoice({platform=process.platform,run=spawn}={}){
  let child=null,waiting=[],rest='',idle=null;
  function close(){clearTimeout(idle);const c=child;child=null;rest='';for(const w of waiting.splice(0))w.bad(Error('voice-closed'));c?.kill();}
  function open(){
    if(child)return;const c=child=run('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-EncodedCommand',Buffer.from(SCRIPT,'utf16le').toString('base64')],{windowsHide:true,stdio:['pipe','pipe','ignore']});
    c.stdout.setEncoding('ascii');c.stdout.on('data',d=>{if(child!==c)return;rest+=d;let i;while((i=rest.indexOf('\n'))>=0){const line=rest.slice(0,i).trim();rest=rest.slice(i+1);if(!line)continue;const w=waiting.shift();if(!w)continue;if(line[0]==='!')w.bad(Error('voice-'+line.slice(1)));else w.ok(new Uint8Array(Buffer.from(line,'base64')));}});
    c.stdin.on('error',()=>{});c.on('error',()=>{if(child===c)close();});c.on('close',()=>{if(child===c)close();});
  }
  return {close,speak(text,lang='ar',speaker=''){
    if(platform!=='win32')return Promise.reject(Error('voice-platform'));
    const say=String(text||'').replace(/\s+/g,' ').trim().slice(0,900);if(!say||!/^[a-z]{2}$/.test(lang))return Promise.reject(Error('voice-text'));
    open();clearTimeout(idle);idle=setTimeout(close,180000);idle.unref?.();
    return new Promise((ok,bad)=>{waiting.push({ok,bad});child.stdin.write(Buffer.from(lang+'\n'+(MEN.includes(speaker)?'Male':'Female')+'\n'+say,'utf8').toString('base64')+'\n');});
  }};
}
