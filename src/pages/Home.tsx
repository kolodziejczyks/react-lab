import { Link } from 'react-router-dom';
import { navigation } from '../data/navigation';

export default function Home() {
  const topics = navigation.filter((n) => n.path !== '/');
  return (
    <div>
      <div className="hero">
        <h2>React Lab</h2>
        <p>
          An interactive learning app with runnable live demos covering core frontend concepts:
          JavaScript, TypeScript, React internals, state management, REST APIs, testing,
          accessibility, performance, and microfrontends.
        </p>
      </div>
      <div className="topic-grid">
        {topics.map((t) => (
          <Link to={t.path} className="topic-card" key={t.path}>
            <h4>{t.label}</h4>
            <p>{t.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
