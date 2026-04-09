import { LoginForm } from "@/components/shared/LoginForm/LoginForm";

export default function LoginPage() {
  return (
    <main
      className="min-h-screen flex flex-col font-body"
      style={{ backgroundColor: "#134729" }}
    >
      <div className="flex-grow flex items-center justify-center p-6 relative overflow-hidden">
        {/* Cercles décoratifs */}
        <div className="absolute inset-0 pointer-events-none">
          <div
            className="absolute -top-20 -left-20 w-80 h-80 rounded-full"
            style={{ backgroundColor: "#2d5f3f" }}
          />
          <div
            className="absolute -bottom-28 -right-16 w-96 h-96 rounded-full"
            style={{ backgroundColor: "#1d5031" }}
          />
          <div
            className="absolute top-1/2 left-1/4 w-48 h-48 rounded-full opacity-30"
            style={{ backgroundColor: "#366848" }}
          />
        </div>

        <div className="z-10 w-full flex justify-center">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
