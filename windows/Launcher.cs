using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Threading;
using System.Windows.Forms;
using System.Reflection;

[assembly: AssemblyTitle("ReelPilot")]
[assembly: AssemblyProduct("ReelPilot")]
[assembly: AssemblyCompany("ReelPilot contributors")]
[assembly: AssemblyDescription("Local video scheduler and system tray controls")]

internal sealed class ReelPilot : ApplicationContext
{
    private const string Origin = "http://127.0.0.1:4317";
    private const string Instance = @"Local\ReelPilot.61d346bb-9709-418c-8e30-8cf05f58de27";
    private readonly NotifyIcon tray;
    private readonly Process worker;
    private readonly EventWaitHandle reopen;
    private readonly System.Windows.Forms.Timer timer;
    private readonly bool quiet;

    [STAThread]
    private static int Main(string[] args)
    {
        bool quiet = Array.IndexOf(args, "--no-browser") >= 0;
        Application.EnableVisualStyles();
        bool first;
        using (var single = new Mutex(true, Instance, out first))
        using (var show = new EventWaitHandle(false, EventResetMode.AutoReset, Instance + ".Open"))
        {
            if (!first)
            {
                if (!quiet) show.Set();
                return 0;
            }
            try
            {
                using (var context = new ReelPilot(show, quiet)) Application.Run(context);
                return 0;
            }
            catch (Exception error)
            {
                if (!quiet) MessageBox.Show(error.Message, "ReelPilot", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 1;
            }
            finally { single.ReleaseMutex(); }
        }
    }

    private ReelPilot(EventWaitHandle show, bool quietMode)
    {
        quiet = quietMode;
        reopen = show;
        var root = AppDomain.CurrentDomain.BaseDirectory;
        var settings = new ProcessStartInfo(Path.Combine(root, "runtime", "node.exe"), "server.js --desktop");
        settings.WorkingDirectory = Path.Combine(root, "app");
        settings.UseShellExecute = false;
        settings.CreateNoWindow = true;
        settings.RedirectStandardOutput = true;
        settings.RedirectStandardError = true;
        settings.EnvironmentVariables.Remove("NODE_OPTIONS");
        settings.EnvironmentVariables.Remove("NODE_PATH");
        worker = new Process {StartInfo = settings};
        bool occupied = false;
        worker.ErrorDataReceived += (sender, e) => {
            if (e.Data != null && e.Data.Contains("EADDRINUSE")) occupied = true;
        };
        worker.Start();
        worker.BeginErrorReadLine();
        var ready = worker.StandardOutput.ReadLineAsync();
        if (!ready.Wait(30000) || ready.Result != "ReelPilot is running at " + Origin)
        {
            if (!worker.HasExited) worker.Kill();
            worker.WaitForExit();
            worker.Dispose();
            throw new Exception(occupied
                ? "Port 4317 is in use. If the source version is running, stop it in Accounts and try again."
                : "ReelPilot could not start. Check access to your local app data and reinstall the application files if needed.");
        }
        var menu = new ContextMenuStrip();
        menu.Items.Add("Open ReelPilot", null, (s, e) => Open(""));
        menu.Items.Add("Queue", null, (s, e) => Open("#queue"));
        menu.Items.Add("Accounts", null, (s, e) => Open("#accounts"));
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Stop ReelPilot", null, (s, e) => StopServer());
        tray = new NotifyIcon {
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath),
            Text = "ReelPilot " + Application.ProductVersion + " - Scheduler running",
            ContextMenuStrip = menu,
            Visible = true
        };
        tray.DoubleClick += (s, e) => Open("");
        timer = new System.Windows.Forms.Timer { Interval = 400 };
        timer.Tick += (s, e) => {
            if (worker.HasExited)
            {
                if (worker.ExitCode != 0 && !quiet)
                    MessageBox.Show("The local scheduler stopped unexpectedly. Reopen ReelPilot and review the queue.", "ReelPilot");
                ExitThread();
            }
            else if (reopen.WaitOne(0)) Open("");
        };
        timer.Start();
        if (!quiet) Open("");
    }

    private void Open(string route)
    {
        if (worker.HasExited) return;
        try { Process.Start(new ProcessStartInfo(Origin + "/" + route) { UseShellExecute = true }); }
        catch { MessageBox.Show("Open " + Origin + " in your browser.", "ReelPilot"); }
    }

    private void StopServer()
    {
        if (worker.HasExited) return;
        try
        {
            var request = (HttpWebRequest)WebRequest.Create(Origin + "/api/stop");
            request.Proxy = null;
            request.Method = "POST";
            request.AllowAutoRedirect = false;
            request.Headers["X-ReelPilot"] = "1";
            request.Headers["Origin"] = Origin;
            request.ContentType = "application/json";
            request.ContentLength = 2;
            request.Timeout = 3000;
            using (var body = request.GetRequestStream()) { body.WriteByte(123); body.WriteByte(125); }
            using (var response = request.GetResponse()) {}
        }
        catch (WebException)
        {
            MessageBox.Show("Could not stop yet. Wait for any upload or sync to finish and try again.", "ReelPilot");
        }
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            timer.Dispose();
            tray.Visible = false;
            tray.Dispose();
            worker.Dispose();
        }
        base.Dispose(disposing);
    }
}
