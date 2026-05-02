import { LoginForm } from "@/components/shared/LoginForm/LoginForm";

export default function LoginPage() {
  return (
    <main
      className="min-h-screen flex flex-col font-body"
      style={{ backgroundColor: "#1b5354" }}
    >
      <div className="flex-grow flex items-center justify-center p-6 relative overflow-hidden">
        {/* Cercles décoratifs */}
        <div className="absolute inset-0 pointer-events-none">
          <div
            className="absolute -top-10 -left-10 w-40 h-40 sm:-top-20 sm:-left-20 sm:w-80 sm:h-80 rounded-full"
            style={{ backgroundColor: "#277475" }}
          />
          <div
            className="absolute -bottom-16 -right-8 w-48 h-48 sm:-bottom-28 sm:-right-16 sm:w-96 sm:h-96 rounded-full"
            style={{ backgroundColor: "#1d5031" }}
          />
          <div
            className="absolute top-1/2 left-1/4 w-24 h-24 sm:w-48 sm:h-48 rounded-full opacity-30"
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
