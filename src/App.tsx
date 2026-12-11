import { lazy, Suspense } from "react";
import { ThemeSonner } from "@/components/ThemeSonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import ErrorBoundary from "./components/ErrorBoundary";
import { useLenisScroll } from "@/hooks/useLenisScroll";
import { SwarmIntro } from "@/components/SwarmIntro";

const Index = lazy(() => import("./pages/Index"));
const NotFound = lazy(() => import("./pages/NotFound"));

const App = () => {
  useLenisScroll(true);

  return (
    <ErrorBoundary>
      <SwarmIntro />
      <TooltipProvider>
        <ThemeSonner />
        <Suspense fallback={null}>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </Suspense>
      </TooltipProvider>
    </ErrorBoundary>
  );
};

export default App;
