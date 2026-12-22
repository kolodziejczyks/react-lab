import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';

const JavaScript = lazy(() => import('./pages/JavaScript'));
const TypeScript = lazy(() => import('./pages/TypeScript'));
const ReactConcepts = lazy(() => import('./pages/ReactConcepts'));
const StateManagement = lazy(() => import('./pages/StateManagement'));
const HtmlCss = lazy(() => import('./pages/HtmlCss'));
const RestApi = lazy(() => import('./pages/RestApi'));
const Testing = lazy(() => import('./pages/Testing'));
const Accessibility = lazy(() => import('./pages/Accessibility'));
const Performance = lazy(() => import('./pages/Performance'));
const Microfrontends = lazy(() => import('./pages/Microfrontends'));
const Pipeline = lazy(() => import('./pages/Pipeline'));

function PageLoader() {
  return <p style={{ color: 'var(--text-muted)' }}>Loading…</p>;
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="javascript" element={<JavaScript />} />
          <Route path="typescript" element={<TypeScript />} />
          <Route path="react" element={<ReactConcepts />} />
          <Route path="state" element={<StateManagement />} />
          <Route path="html-css" element={<HtmlCss />} />
          <Route path="rest-api" element={<RestApi />} />
          <Route path="testing" element={<Testing />} />
          <Route path="a11y" element={<Accessibility />} />
          <Route path="performance" element={<Performance />} />
          <Route path="microfrontends" element={<Microfrontends />} />
          <Route path="pipeline" element={<Pipeline />} />
          <Route path="*" element={<Home />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
