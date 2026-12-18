using System;
using System.IO;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

// Draw the local paper-plane mark at native Windows icon sizes.
internal static class IconBuilder
{
    static byte[] Render(int size)
    {
        using (var bitmap = new Bitmap(size, size, PixelFormat.Format32bppArgb))
        using (var g = Graphics.FromImage(bitmap))
        using (var bytes = new MemoryStream())
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.ScaleTransform(size/256f, size/256f);
            using (var path = new GraphicsPath())
            using (var color = new LinearGradientBrush(new Rectangle(0,0,256,256),
                Color.FromArgb(255,141,78), Color.FromArgb(232,57,25),65))
            {
                path.AddArc(4,4,110,110,180,90);
                path.AddArc(142,4,110,110,270,90);
                path.AddArc(142,142,110,110,0,90);
                path.AddArc(4,142,110,110,90,90);
                path.CloseFigure();
                g.FillPath(color,path);
            }
            using (var fold = new SolidBrush(Color.FromArgb(255,194,163)))
                g.FillPolygon(fold, new[]{ new Point(90,136), new Point(99,208), new Point(147,168), new Point(189,84) });
            g.FillPolygon(Brushes.White, new[]{ new Point(32,119), new Point(219,49),
                new Point(164,213), new Point(111,157), new Point(186,82),new Point(89,139) });
            bitmap.Save(bytes,ImageFormat.Png);
            return bytes.ToArray();
        }
    }

    public static void Main(string[] args)
    {
        int[] sizes = {16,20,24,32,40,48,64,128,256};
        var icons = Array.ConvertAll(sizes,Render);
        using (var w = new BinaryWriter(File.Create(args[0])))
        {
            w.Write((short)0); w.Write((short)1); w.Write((short)sizes.Length);
            int offset = 6 + sizes.Length * 16;
            for(int i=0; i<sizes.Length; i++)
            {
                w.Write((byte)sizes[i]); w.Write((byte)sizes[i]); w.Write((short)0);
                w.Write((short)1); w.Write((short)32);
                w.Write(icons[i].Length); w.Write(offset);
                offset += icons[i].Length;
            }
            foreach(var icon in icons) w.Write(icon);
        }
    }
}
