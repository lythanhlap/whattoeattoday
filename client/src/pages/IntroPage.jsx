import { useLocale } from '../lib/locale.js';
import { useLayoutEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { mountLanding } from '../features/intro/mountLanding.js';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import '../features/intro/intro.css';

export default function IntroPage() {
  const { locale } = useLocale();
  const root = useRef(null);
  const navigate = useNavigate();

  useDocumentMeta({
    title: 'Bếp Nhà · Hôm nay nấu gì?',
    description: 'Khám phá phở bò, bún chả và cơm tấm của Bếp Nhà, chọn khẩu phần và nấu theo từng bước.',
    url: `${window.location.origin}/`,
  });

  useLayoutEffect(() => mountLanding(root.current, (route, state) => navigate(route, { state }), locale), [navigate, locale]);

  return <div ref={root} />;
}
