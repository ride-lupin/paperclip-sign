import { Outlet } from 'react-router-dom';
import { FileText } from 'lucide-react';

export function SigningLayout() {
  return (
    <div className="min-h-screen bg-muted/40">
      <header className="bg-white border-b">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          <span className="font-semibold">ContractSign</span>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
