export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <main
        id="main-content"
        tabIndex={-1}
        className="flex w-full max-w-sm justify-center outline-none"
      >
        {children}
      </main>
    </div>
  );
}

