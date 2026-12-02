import { useEffect, useState } from 'react';
import './Hero.css';

const Hero = ({ title, subtitle, info }) => {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let frame2 = 0;
    const frame1 = requestAnimationFrame(() => {
      frame2 = requestAnimationFrame(() => setLoaded(true));
    });
    return () => {
      cancelAnimationFrame(frame1);
      cancelAnimationFrame(frame2);
    };
  }, []);

  return (
    <section className="hero">
      <div className="container section-padding">
        <div className={`hero-content ${loaded ? 'animate-in' : ''}`}>
          <div className="hero-logo-placeholder">
            <h1 className="slide-up-1">{title}</h1>
          </div>
          
          <h2 className="hero-subtitle slide-up-2">
            {subtitle}
          </h2>
          
          <p className="hero-info slide-up-3">
            {info}
          </p>
        </div>
      </div>
    </section>
  );
};

export default Hero;
