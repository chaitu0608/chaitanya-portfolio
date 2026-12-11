import { lazy, Suspense } from "react";
import { ThemeSonner } from "@/components/ThemeSonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import ErrorBoundary from "./components/ErrorBoundary";
import { useLenisScroll } from "@/hooks/useLenisScroll";

const Index = lazy(() => import("./pages/Index"));
const NotFound = lazy(() => import("./pages/NotFound"));

const App = () => {
  useLenisScroll(true);

  return (
    <ErrorBoundary>
      <TooltipProvider>
        <ThemeSonner />
        <Suspense fallback={null}>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/jhukega-nahi-sala/*" element={<Index />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </Suspense>
      </TooltipProvider>
    </ErrorBoundary>
  );
};

export default App;
