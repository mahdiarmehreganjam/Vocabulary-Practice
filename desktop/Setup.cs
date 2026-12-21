using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using Microsoft.Win32;
class Setup : Form {
 static string folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"VocabularyOnline","App");
 static string exe=Path.Combine(folder,"Practice.exe");
 const string reg=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\VocabularyOnlineMJ";
 static string Link(Environment.SpecialFolder f){return Path.Combine(Environment.GetFolderPath(f),"Vocabulary Online.lnk");}
 static void Shortcut(Environment.SpecialFolder f){
 dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
 dynamic link=shell.CreateShortcut(Link(f));link.TargetPath=exe;link.WorkingDirectory=folder;link.Save();
 }
 static void Extract(string dest){
 Directory.CreateDirectory(dest);
 using(var input=Assembly.GetExecutingAssembly().GetManifestResourceStream("payload"))
 using(var zip=new ZipArchive(input,ZipArchiveMode.Read)){
 foreach(var e in zip.Entries){
 if(e.Name!=e.FullName||e.Name.Contains(":"))throw new InvalidDataException();
 using(var output=File.Create(Path.Combine(dest,e.Name)))using(var stream=e.Open())stream.CopyTo(output);
 }
 }
 }
 static void InstallFiles(){
 string stage=folder+"-"+Guid.NewGuid().ToString("N");
 Extract(stage);
 string backup=stage+"-old";
 if(Directory.Exists(folder))Directory.Move(folder,backup);
 try{Directory.Move(stage,folder);}
 catch{if(Directory.Exists(backup))Directory.Move(backup,folder);throw;}
 if(Directory.Exists(backup)){
 foreach(string file in Directory.GetFiles(folder)){
 string old=Path.Combine(backup,Path.GetFileName(file));
 try{if(File.Exists(old))File.Delete(old);}catch(IOException){}
 }
 try{Directory.Delete(backup,false);}catch(IOException){}
 }
 }
 Label title=new Label(),body=new Label(); Button next=new Button(),back=new Button();CheckBox desktop=new CheckBox(),consent=new CheckBox();
 int page=0;
 Setup(){
 Text="Vocabulary Online __VERSION__  |  نصب";StartPosition=FormStartPosition.CenterScreen;
 ClientSize=new Size(570,385);FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;
 Font=new Font("Segoe UI",11);RightToLeft=RightToLeft.Yes;BackColor=Color.FromArgb(21,27,56);ForeColor=Color.White;
 title.SetBounds(28,24,515,50);title.Font=new Font(Font.FontFamily,18,FontStyle.Bold);title.ForeColor=Color.FromArgb(202,189,255);
 body.SetBounds(28,85,515,132);desktop.SetBounds(28,225,515,30);consent.SetBounds(28,260,515,30);
 desktop.Text="ساخت میانبر روی دسکتاپ";desktop.Checked=true;consent.Text="با نصب برنامه و اجزای همراه آن موافقم";
 next.SetBounds(28,315,155,44);back.SetBounds(196,315,120,44);
 next.BackColor=Color.FromArgb(101,83,205);back.BackColor=Color.FromArgb(53,61,101);
 foreach(var b in new[]{next,back}){b.FlatStyle=FlatStyle.Flat;b.FlatAppearance.BorderSize=0;}
 Controls.AddRange(new Control[]{body,title,desktop,consent,next,back});
 back.Click+=delegate{if(page==1){page=0;Render();}else Close();};
 consent.CheckedChanged+=delegate{next.Enabled=consent.Checked||page!=1;};
 next.Click+=delegate{
 try{
 if(page==0){page=1;Render();return;}
 if(page==2){Process.Start(exe);Close();return;}
 if(!consent.Checked)return;
 next.Enabled=back.Enabled=false;next.Text="در حال نصب…";Refresh();
 InstallFiles();Shortcut(Environment.SpecialFolder.Programs);if(desktop.Checked)Shortcut(Environment.SpecialFolder.DesktopDirectory);
 using(var key=Registry.CurrentUser.CreateSubKey(reg)){
 key.SetValue("DisplayName","Vocabulary Online");key.SetValue("DisplayVersion","__VERSION__");key.SetValue("DisplayIcon",exe);
 key.SetValue("UninstallString","\""+Path.Combine(folder,"Remove.exe")+"\"");
 }
 page=2;Render();
 }catch(Exception e){MessageBox.Show("اگر برنامه باز است از کنار ساعت ویندوز خروج کامل را بزنید.\n"+e.Message);Render();}
 };
 Render();
 }
 void Render(){
 title.Text=new[]{"تمرین کلمات و واژه‌ها","تنظیمات نصب","نصب انجام شد"}[page];
 body.Text=new[]{"نسخهٔ ویندوز ۶۴ بیتی\n\n۸۷۲ کارت فارسی، انگلیسی و عربی همراه با آزمون و فلش‌کارت.\nبرای ورود اینترنت لازم است. برنامه از مرورگر پیش‌فرض استفاده می‌کند.","برنامه و نسخهٔ اختصاصی Node.js در حساب ویندوز شما نصب می‌شوند. فضای مورد نیاز حدود ۱۰۰ مگابایت است.\n"+folder,"با حسابی که مدیر در اختیارتان گذاشته وارد شوید. دفعات بعد از منوی شروع وارد شوید.\n\nبرای بستن کامل برنامه از نشان کنار ساعت ویندوز استفاده کنید."}[page];
 desktop.Visible=consent.Visible=page==1;
 next.Text=new[]{"بعدی","نصب","اجرای برنامه"}[page];back.Text=new[]{"انصراف","بازگشت","پایان"}[page];back.Enabled=true;next.Enabled=page!=1||consent.Checked;
 }
 [STAThread] static void Main(string[] args){
 Application.EnableVisualStyles();
 if(args.Length==1&&args[0]=="--verify"){Extract(Path.Combine(Environment.CurrentDirectory,"verify-"+Guid.NewGuid().ToString("N")));return;}
 if(args.Length==2&&args[0]=="--apply"){
 try{
 int pid=int.Parse(args[1]);
 try{using(var previous=Process.GetProcessById(pid)){if(!previous.WaitForExit(30000))throw new Exception("برنامه هنوز باز است");}}catch(ArgumentException){}
 System.Threading.Thread.Sleep(1500);
 InstallFiles();
 using(var key=Registry.CurrentUser.CreateSubKey(reg)){key.SetValue("DisplayVersion","__VERSION__");}
 Process.Start(exe);
 }catch(Exception e){MessageBox.Show("نصب نسخه جدید انجام نشد. "+e.Message);}
 return;
 }
 Application.Run(new Setup());
 }
}


