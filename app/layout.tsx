
import "./globals.css";

export const metadata = {
  title: "CourseERP",
  description: "Course Business Management System",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
