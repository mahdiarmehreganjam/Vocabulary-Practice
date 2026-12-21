using System;
using System.IO;
using System.Windows.Forms;
using System.Diagnostics;
using System.Drawing;
using System.Threading;
class Launcher {
 [STAThread] static void Main(){
 bool first;
 using(var signal=new EventWaitHandle(false,EventResetMode.AutoReset,"Local\\VPOnline1295",out first)){
 if(!first){signal.Set();return;}
 string dir=AppDomain.CurrentDomain.BaseDirectory;
 var info=new ProcessStartInfo(Path.Combine(dir,"node.exe"),"server.cjs"){WorkingDirectory=dir,UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardInput=true};
 foreach(var k in new[]{"PUBLIC_ORIGIN","NODE_OPTIONS","NODE_PATH"})info.EnvironmentVariables.Remove(k);
 info.EnvironmentVariables["DB_FILE"]=Path.Combine(Directory.GetParent(dir.TrimEnd('\\')).FullName,"school.sqlite");
 info.EnvironmentVariables["PORT"]="0";
 info.EnvironmentVariables["VP_DESKTOP"]="1";
 Process p=null;
 try{
 p=Process.Start(info);
 string url=p.StandardOutput.ReadLine();
 if(url==null||!url.StartsWith("http://127.0.0.1:"))throw new Exception("خطا در اجرای سرویس محلی");
 Action open=delegate{Process.Start(new ProcessStartInfo(url){UseShellExecute=true});};
 using(var tray=new NotifyIcon()){tray.Text="Vocabulary Online";tray.Icon=SystemIcons.Application;
 var menu=new ContextMenuStrip();
 menu.Items.Add("باز کردن تمرین",null,delegate{open();});
 menu.Items.Add("خروج کامل",null,delegate{Application.ExitThread();});
 tray.ContextMenuStrip=menu;tray.DoubleClick+=delegate{open();};tray.Visible=true;
 var tick=new System.Windows.Forms.Timer(){Interval=500};
 tick.Tick+=delegate{if(p.HasExited)Application.ExitThread();else if(signal.WaitOne(0))open();};
 tick.Start();open();Application.Run();tray.Visible=false;}
 }catch(Exception e){MessageBox.Show(e.Message,"Vocabulary Online");}
 finally{if(p!=null&&!p.HasExited)p.StandardInput.Close();}
 }
 }
}
