using System;
using System.IO;
using System.Windows.Forms;
using Microsoft.Win32;
class RemoveApp{
 [STAThread] static void Main(){
 if(MessageBox.Show("برنامه حذف شود؟ حساب‌ها و سابقه تمرین حفظ می‌شوند.","Vocabulary Online",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
 try{
 var dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"VocabularyOnline","App");
 foreach(var f in new[]{"node.exe","Practice.exe","node-license.txt","LICENSE","study.js","study.html","account.js","login.html","config.json","updater.cjs","style.css","server.cjs"})File.Delete(Path.Combine(dir,f));
 foreach(var f in new[]{Environment.SpecialFolder.DesktopDirectory,Environment.SpecialFolder.Programs})File.Delete(Path.Combine(Environment.GetFolderPath(f),"Vocabulary Online.lnk"));
 Registry.CurrentUser.DeleteSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\VocabularyOnlineMJ",false);
 MessageBox.Show("برنامه حذف شد.");
 }catch(Exception e){MessageBox.Show("ابتدا برنامه را از کنار ساعت ویندوز ببندید.\n"+e.Message);}
 }
}
