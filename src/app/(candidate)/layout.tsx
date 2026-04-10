export default function CandidateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-muted/30 px-4 py-10">
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-3xl outline-none"
      >
        {children}
      </main>
    </div>
  );
}
