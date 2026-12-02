import { useMemo, useState } from 'react';
import Hero from '../components/Hero';
import Gallery from '../components/Gallery';
import Footer from '../components/Footer';
import StatusModal from '../components/StatusModal';
import { useAudio } from '../components/AudioProvider';
import { useLanguage } from '../context/LanguageContext';
import { useContent } from '../context/ContentContext';
import { pickLocalized } from '../lib/cms';
import '../components/RegistrationInfo.css';
import '../components/Contact.css';

const Weddings = () => {
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
  const [status, setStatus] = useState('idle');
  const { playSuccessTrill, playClickPulse, playHoverChime } = useAudio();
  const { lang, t } = useLanguage();
  const { getSectionWorks, sectionSettings, globalSettings } = useContent();
  const copy = t.weddings;
  const overrides = sectionSettings.weddings || {};

  const heroTitle = pickLocalized(overrides.heroTitle, lang, copy.heroTitle);
  const heroSubtitle = pickLocalized(overrides.heroSubtitle, lang, copy.heroSubtitle);
  const heroInfo = pickLocalized(overrides.heroInfo, lang, copy.heroInfo);

  const weddingItems = useMemo(() => {
    const dbWorks = getSectionWorks('weddings');
    const textBlocks = [
      { id: 't1', type: 'text', size: 'small', title: copy.items.t1Title, content: copy.items.t1Content },
      { id: 't2', type: 'text', size: 'small', title: copy.items.t2Title, content: copy.items.t2Content },
      { id: 't3', type: 'text', size: 'small', title: copy.items.t3Title, content: copy.items.t3Content },
      { id: 't4', type: 'text', size: 'medium', title: copy.items.t4Title, content: copy.items.t4Content },
    ];
    const imageItems = dbWorks.length
      ? dbWorks.map((w) => ({
          id: w.id,
          type: 'image',
          src: w.image_url,
          size: w.bento_size || 'medium',
          title: pickLocalized(w.title, lang, 'Wedding'),
        }))
      : [
          { id: 1, type: 'image', src: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=80', size: 'large', title: copy.items[1] },
          { id: 2, type: 'image', src: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=800&q=80', size: 'small', title: copy.items[2] },
          { id: 3, type: 'image', src: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=800&q=80', size: 'medium', title: copy.items[3] },
          { id: 4, type: 'image', src: 'https://images.unsplash.com/photo-1606800052052-a08af7148866?auto=format&fit=crop&w=800&q=80', size: 'medium', title: copy.items[4] },
          { id: 5, type: 'image', src: 'https://images.unsplash.com/photo-1532712938736-59c7ea0e2831?auto=format&fit=crop&w=1200&q=80', size: 'large', title: copy.items[5] },
          { id: 6, type: 'image', src: 'https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=800&q=80', size: 'medium', title: copy.items[6] },
          { id: 7, type: 'image', src: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1600&q=80', size: 'wide', title: copy.items[7] },
        ];

    const merged = [];
    let textIdx = 0;
    imageItems.forEach((img, idx) => {
      merged.push(img);
      if ((idx === 1 || idx === 3 || idx === 5) && textBlocks[textIdx]) {
        merged.push(textBlocks[textIdx++]);
        if (idx === 3 && textBlocks[textIdx]) {
          merged.push(textBlocks[textIdx++]);
        }
      }
    });
    while (textIdx < textBlocks.length) {
      merged.push(textBlocks[textIdx++]);
    }
    return merged;
  }, [getSectionWorks, copy.items, lang]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('loading');
    playClickPulse();

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, type: 'Wedding Inquiry' })
      });

      if (!response.ok) throw new Error('Failed to send message');
      
      setStatus('success');
      playSuccessTrill();
      setFormData({ name: '', email: '', message: '' });
      setTimeout(() => setStatus('idle'), 5000);
    } catch (error) {
      console.error(error);
      setStatus('error');
      setTimeout(() => setStatus('idle'), 5000);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.id]: e.target.value });
  };

  return (
    <>
      <StatusModal status={status} successMsg={copy.successMsg} errorMsg={copy.errorMsg} />
      <main id="top" style={{ position: 'relative', zIndex: 1 }}>
        <Hero 
          title={heroTitle} 
          subtitle={heroSubtitle} 
          info={heroInfo} 
        />
        
        {/* Merged Contact Section using RegistrationInfo grid */}
        <section id="registration-info" className="registration-info-wrapper">
          <div className="registration-info section-padding container">
            <div className="info-grid">
              <div className="info-content">
                <h2>{copy.storyHeading}</h2>
                <p style={{marginBottom: '2rem'}}>
                  {copy.storyBody}
                </p>
                <p>{copy.storyCta}</p>
              </div>
              
              <div id="contact" className="registration-box" style={{textAlign: 'left'}}>
                <h3 style={{marginBottom: '1.5rem', fontSize: '1.5rem'}}>{copy.formHeading}</h3>
                <form className="main-contact-form" onSubmit={handleSubmit}>
                  <div className="form-group" style={{marginBottom: '1.2rem'}}>
                    <label htmlFor="name" style={{display: 'block', fontSize: '0.8rem', marginBottom: '0.5rem', opacity: 0.7}}>{copy.nameLabel}</label>
                    <input type="text" id="name" placeholder={copy.namePlaceholder} value={formData.name} onChange={handleChange} required style={{width: '100%', padding: '0.8rem', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.3)', color: '#111', borderRadius: '8px'}} />
                  </div>
                  <div className="form-group" style={{marginBottom: '1.2rem'}}>
                    <label htmlFor="email" style={{display: 'block', fontSize: '0.8rem', marginBottom: '0.5rem', opacity: 0.7}}>{copy.emailLabel}</label>
                    <input type="email" id="email" placeholder={copy.emailPlaceholder} value={formData.email} onChange={handleChange} required style={{width: '100%', padding: '0.8rem', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.3)', color: '#111', borderRadius: '8px'}}/>
                  </div>
                  <div className="form-group" style={{marginBottom: '1.5rem'}}>
                    <label htmlFor="message" style={{display: 'block', fontSize: '0.8rem', marginBottom: '0.5rem', opacity: 0.7}}>{copy.detailsLabel}</label>
                    <textarea id="message" rows="4" placeholder={copy.detailsPlaceholder} value={formData.message} onChange={handleChange} required style={{width: '100%', padding: '0.8rem', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.3)', color: '#111', borderRadius: '8px'}}></textarea>
                  </div>
                  
                  <button type="submit" className="btn btn-primary" disabled={status === 'loading'} style={{width: '100%'}} onMouseEnter={() => playHoverChime()}>
                    {status === 'loading' ? copy.sending : copy.submit}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>

        <div style={{ marginTop: '4rem' }}>
          <Gallery items={weddingItems} />
        </div>
        
        {/* Liquid Glass View Full Portfolio Button */}
        <div id="full-portfolio" style={{ display: 'flex', justifyContent: 'center', margin: '4rem 0 8rem 0', padding: '0 1rem' }}>
          <a 
            href={globalSettings.weddingsPortfolioUrl || 'https://efectophotography.pic-time.com/portfolio'} 
            target="_blank" 
            rel="noopener noreferrer" 
            style={{ 
              display: 'inline-block',
              maxWidth: '100%',
              textAlign: 'center',
              padding: '1.1rem clamp(1.5rem, 5vw, 3.5rem)', 
              fontSize: 'clamp(0.9rem, 3vw, 1.1rem)', 
              borderRadius: '100px', 
              background: 'rgba(255, 255, 255, 0.34)', 
              backdropFilter: 'blur(var(--glass-blur)) saturate(var(--glass-saturate))', 
              WebkitBackdropFilter: 'blur(var(--glass-blur)) saturate(var(--glass-saturate))',
              border: '1px solid rgba(255, 255, 255, 0.6)', 
              color: '#000',
              textDecoration: 'none',
              fontWeight: '600',
              letterSpacing: '0.05em',
              transition: 'all 0.3s ease',
              boxShadow: '0 8px 32px rgba(0,0,0,0.05)'
            }}
            onMouseEnter={(e) => {
              e.target.style.background = 'rgba(255, 255, 255, 0.45)';
              e.target.style.transform = 'scale(1.05)';
              playHoverChime();
            }}
            onMouseLeave={(e) => {
              e.target.style.background = 'rgba(255, 255, 255, 0.34)';
              e.target.style.transform = 'scale(1)';
            }}
            onClick={() => playClickPulse()}
          >
            {copy.fullPortfolioBtn}
          </a>
        </div>
      </main>
      <Footer />
    </>
  );
};

export default Weddings;
