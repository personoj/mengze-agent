using System;
using System.IO;
using System.Net;
using System.Text;
using System.Diagnostics;
using System.Drawing;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("梦泽")]
[assembly: AssemblyProduct("梦泽 · 产业研判")]
[assembly: AssemblyVersion("1.0.0.0")]

internal sealed class Mengze : ApplicationContext
{
    private const int DefaultPort = 12424;
    private readonly string location;
    private readonly string address;
    private readonly string working;
    private Process service;
    private NotifyIcon tray;
    private readonly bool preview;
    private bool finishing;

    internal Mengze(int port, bool previewMode)
    {
        location = AppDomain.CurrentDomain.BaseDirectory;
        working = Path.Combine(location, "应用资源");
        preview = previewMode;
        address = "http://127.0.0.1:" + port.ToString() + "/";
    }
    private bool Ready()
    {
        try
        {
            HttpWebRequest check = WebRequest.CreateHttp(address + "api/health");
            check.Timeout = 400;
            check.ReadWriteTimeout = 400;
            check.Proxy = null;
            check.AllowAutoRedirect = false;
            using (HttpWebResponse result=(HttpWebResponse)check.GetResponse())
            using (var text=new StreamReader(result.GetResponseStream(),Encoding.UTF8))
            {
                if (result.StatusCode != HttpStatusCode.OK || result.ContentLength > 1024) return false;
                return text.ReadLine().Contains("\"app\":\"mengze\"");
            }
        }
        catch {return false;}
    }
    private bool Begin(int port)
    {
        var start = new ProcessStartInfo();
        start.FileName = Path.Combine(working, "node.exe");
        start.WorkingDirectory = working;
        start.Arguments = "--disable-warning=ExperimentalWarning server/index.ts --desktop";
        start.CreateNoWindow = true;
        start.WindowStyle = ProcessWindowStyle.Hidden;
        start.UseShellExecute = false;
        start.RedirectStandardInput = true;
        start.EnvironmentVariables["MENGZE_PORT"]=port.ToString();
        start.EnvironmentVariables["MENGZE_TEST"]=preview?"1":"0";
        service=Process.Start(start);
        for(int i=0;i<90;i++){
            if(service.HasExited)return false;
            if(Ready()&&!service.HasExited)return true;
            Thread.Sleep(115);
        }
        return false;
    }
    private void Open(string url)
    {
        if(preview)return;
        try {Process.Start(new ProcessStartInfo(url){UseShellExecute=true});}
        catch {MessageBox.Show("请在浏览器打开\r\n"+url,"梦泽",MessageBoxButtons.OK,MessageBoxIcon.Information);}
    }
    private void SetupTray()
    {
        var menu=new ContextMenuStrip();
        menu.Items.Add("打开梦泽",null,delegate {Open(address);});
        string movie=Path.Combine(location,"梦泽讲解.mp4");
        if(File.Exists(movie))menu.Items.Add("播放中文讲解",null,delegate {Open(movie);});
        menu.Items.Add("体验路线与实拍",null,delegate {Open(Path.Combine(location,"打开之前.html"));});
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("退出本机服务",null,delegate {ExitThread();});
        tray=new NotifyIcon(){
            Text="梦泽 · 仅本机运行",
            Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath),
            ContextMenuStrip=menu,
            Visible=true
        };
        tray.DoubleClick+=delegate {Open(address);};
        service.EnableRaisingEvents=true;
        var timer=new System.Windows.Forms.Timer(){Interval=1500};
        timer.Tick+=delegate {
            if(!finishing&&service.HasExited){
                timer.Stop();
                MessageBox.Show("本机服务已关闭。请重新打开梦泽。","梦泽",MessageBoxButtons.OK,MessageBoxIcon.Information);
                ExitThread();
            }
        };
        timer.Start();
        Application.ApplicationExit+=delegate {timer.Stop();timer.Dispose();};
    }
    internal void Stop()
    {
        if(finishing)return;
        finishing=true;
        if(tray!=null){tray.Visible=false;tray.Dispose();}
        if(service==null)return;
        try{
            if(!service.HasExited){
                service.StandardInput.WriteLine("close");
                service.StandardInput.Close();
                service.WaitForExit(5000);
            }
        }catch{}
        service.Dispose();
    }
    protected override void ExitThreadCore()
    {
        Stop();
        base.ExitThreadCore();
    }
    [STAThread]
    private static int Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        bool probe=Array.IndexOf(args,"--smoke")>=0;
        bool quiet=Array.IndexOf(args,"--quiet")>=0;
        int port=probe?12439:DefaultPort;
        var app=new Mengze(port,probe);
        try
        {
            if(app.Ready()){
                if(probe)return 2;
                if(!quiet)app.Open(app.address);
                return 0;
            }
            if(!app.Begin(port)){
                if(!probe&&app.Ready()){if(!quiet)app.Open(app.address);return 0;}
                if(!probe)MessageBox.Show("未能启动梦泽。请确认文件已完整解压至可写目录，且本机端口 12424 可用。","梦泽",MessageBoxButtons.OK,MessageBoxIcon.Warning);
                return 3;
            }
            if(probe)return 0;
            app.SetupTray();
            if(!quiet)app.Open(app.address);
            Application.Run(app);
            return 0;
        }
        catch
        {
            if(!probe)MessageBox.Show("未能读取应用资源。请保留解压后的文件夹结构。","梦泽",MessageBoxButtons.OK,MessageBoxIcon.Warning);
            return 4;
        }
        finally {app.Stop();}
    }
}
