import { useEffect, useRef, useState } from 'react';
import { useAudio } from './AudioProvider';
import { useLanguage } from '../context/LanguageContext';
import StatusModal from './StatusModal';
import './Contact.css';

const Contact = ({ initialMessage = '' }) => {
  const formRef = useRef(null);
  const [formData, setFormData] = useState(() => ({
    name: '',
    email: '',
    message: initialMessage,
  }));
  const [status, setStatus] = useState('idle');
  const { playSuccessTrill, playClickPulse } = useAudio();
  const { t } = useLanguage();

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('animate-in');
          }
        });
      },
      { threshold: 0.2 }
    );

    if (formRef.current) {
      observer.observe(formRef.current);
    }

    return () => observer.disconnect();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('loading');
    playClickPulse();

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, type: 'Project Inquiry' })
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
      <StatusModal status={status} successMsg={t.contact.successMsg} errorMsg={t.contact.errorMsg} />
      <section id="contact" className="contact-section section-padding container">
        <div className="contact-grid" ref={formRef}>
          <div className="contact-text">
            <h2>{t.contact.heading}</h2>
            <p>{t.contact.description}</p>
          </div>
          <div className="contact-form-wrapper">
            <form className="main-contact-form" onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="name">{t.contact.nameLabel}</label>
                <input type="text" id="name" placeholder={t.contact.namePlaceholder} value={formData.name} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label htmlFor="email">{t.contact.emailLabel}</label>
                <input type="email" id="email" placeholder={t.contact.emailPlaceholder} value={formData.email} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label htmlFor="message">{t.contact.detailsLabel}</label>
                <textarea id="message" rows="5" placeholder={t.contact.detailsPlaceholder} value={formData.message} onChange={handleChange} required></textarea>
              </div>
              
              <button type="submit" className="btn btn-primary btn-submit" disabled={status === 'loading'}>
                {status === 'loading' ? t.contact.sending : t.contact.submit}
              </button>
            </form>
          </div>
        </div>
      </section>
    </>
  );
};

export default Contact;
