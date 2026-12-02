const fs=require('node:fs/promises'),path=require('node:path'),{promisify}=require('node:util'),{execFile}=require('node:child_process');
const id='com.ahmedelbehiry.azureiptvstudio';
async function register(app,shell,needed){
 if(process.platform!=='win32'||!app.isPackaged)return;const dir=app.getPath('userData'),state=path.join(dir,'renewal-task-path.txt'),exe=process.execPath,goal=needed?exe:'';
 const previous=await fs.readFile(state,'utf8').catch(()=>'');if(previous===goal)return;
 const menu=path.join(app.getPath('appData'),'Microsoft','Windows','Start Menu','Programs','Azure IPTV Studio.lnk');
 if(needed){const icon=path.join(dir,'azure-notification.ico');await fs.copyFile(path.join(__dirname,'assets','azure.ico'),icon);shell.writeShortcutLink(menu,'create',{target:exe,cwd:path.dirname(exe),icon,iconIndex:0,appUserModelId:id});}
 const name='Azure IPTV Studio Renewal '+require('node:crypto').createHash('sha256').update(dir).digest('hex').slice(0,10);
 const args=needed?['/Create','/TN',name,'/SC','DAILY','/ST','09:00','/IT','/RL','LIMITED','/TR','"'+exe+'" --renewal-reminder','/F']:['/Delete','/TN',name,'/F'];
 await promisify(execFile)(path.join(process.env.SystemRoot||'C:\\Windows','System32','schtasks.exe'),args,{windowsHide:true,timeout:10000});await fs.writeFile(state,goal,{mode:0o600});
}
module.exports={id,register};
