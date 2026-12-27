using System;
using System.IO;
using ElmSharp;
using Tizen.Applications;
using Tizen.WebView;

namespace TubeHausProbe
{
    internal sealed class Program : CoreUIApplication
    {
        private Window window;
        private WebView browser;
        private Label status;

        protected override void OnCreate()
        {
            base.OnCreate();
            window = new Window("TubeHaus Native Probe");
            window.BackButtonPressed += (sender, args) => Exit();
            window.Show();
            if (Chromium.Initialize() <= 0)
            {
                status = new Label(window)
                {
                    Text = "<align=center><font_size=34>TubeHaus Native Probe<br/>" +
                           "Телевизор не запустил WebView.<br/>" +
                           "Для выхода нажмите Назад.</font_size></align>",
                    WeightX = 1,
                    WeightY = 1,
                    AlignmentX = -1,
                    AlignmentY = -1
                };
                window.AddResizeObject(status);
                status.Show();
                return;
            }
            browser = new WebView(window) { WeightX = 1, WeightY = 1, AlignmentX = -1, AlignmentY = -1 };
            window.AddResizeObject(browser);
            browser.Show();
            browser.SetFocus(true);
            string appId = ApplicationInfo.ApplicationId.ToLowerInvariant();
            using (var stream = typeof(Program).Assembly.GetManifestResourceStream("TubeHaus.Player"))
            using (var reader = new StreamReader(stream))
                browser.LoadHtml(reader.ReadToEnd(), "https://" + appId + "/");
        }

        private static void Main(string[] args)
        {
            Elementary.Initialize();
            using (var app = new Program()) app.Run(args);
        }
    }
}
