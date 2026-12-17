
import "./globals.css";
import AppLayout from "../components/AppLayout";

export const metadata = {
  title: "Growth Quest | Level Up Your Life",
  description:
    "An AI-powered personal growth platform. Set goals, complete missions, learn and level up."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="bg-[#09090f] text-white">
        <AppLayout>
          {children}
        </AppLayout>
      </body>
    </html>
  );
}
