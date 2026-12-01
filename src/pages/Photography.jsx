import { useMemo } from 'react';
import Hero from '../components/Hero';
import RegistrationInfo from '../components/RegistrationInfo';
import ServicesList from '../components/ServicesList';
import Gallery from '../components/Gallery';
import Contact from '../components/Contact';
import Footer from '../components/Footer';
import { useLanguage } from '../context/LanguageContext';

const Photography = () => {
  const { t } = useLanguage();
  const copy = t.photography;

  const photographyItems = useMemo(
    () => [
      { id: 1, type: 'image', src: '/gallery1.jpg', size: 'large', title: copy.items[1] },
      { id: 2, type: 'image', src: '/gallery2.jpg', size: 'small', title: copy.items[2] },
      { id: 't1', type: 'text', size: 'small', title: copy.items.t1Title, content: copy.items.t1Content },
      { id: 3, type: 'image', src: '/gallery3.jpg', size: 'medium', title: copy.items[3] },
      { id: 4, type: 'image', src: '/gallery4.jpg', size: 'medium', title: copy.items[4] },
      { id: 't2', type: 'text', size: 'small', title: copy.items.t2Title, content: copy.items.t2Content },
      { id: 't3', type: 'text', size: 'small', title: copy.items.t3Title, content: copy.items.t3Content },
      { id: 5, type: 'image', src: '/gallery5.jpg', size: 'large', title: copy.items[5] },
      { id: 6, type: 'image', src: '/gallery6.jpg', size: 'medium', title: copy.items[6] },
      { id: 't4', type: 'text', size: 'medium', title: copy.items.t4Title, content: copy.items.t4Content },
      { id: 7, type: 'image', src: '/gallery7.jpg', size: 'wide', title: copy.items[7] },
    ],
    [copy]
  );

  return (
    <>
      <main style={{ position: 'relative', zIndex: 1 }}>
        <Hero 
          title={copy.heroTitle} 
          subtitle={copy.heroSubtitle} 
          info={copy.heroInfo} 
        />
        <ServicesList services={copy.services} title={copy.servicesTitle} />
        <RegistrationInfo 
          title={copy.regTitle} 
          desc={copy.regDesc} 
          actionText={copy.regAction}
        />
        <Gallery items={photographyItems} />
        <Contact />
      </main>
      <Footer />
    </>
  );
};

export default Photography;
