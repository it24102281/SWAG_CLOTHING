import React from "react";
import { Link } from "react-router-dom";
import {
  FaBullseye,
  FaGem,
  FaRocket,
  FaShippingFast,
  FaTags,
  FaTshirt,
  FaEye,
} from "react-icons/fa";

const imageFallbacks = {
  hero: "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1200&q=80",
  story: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=80",
  gallery1: "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=900&q=80",
  gallery2: "https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=900&q=80",
  gallery3: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=900&q=80",
  gallery4: "https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=900&q=80",
  trust: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=1400&q=80",
};

const missionVision = [
  {
    title: "Our Mission",
    description:
      "To make premium streetwear and oversized essentials accessible to every trend-conscious shopper who values comfort and confidence.",
    icon: FaBullseye,
  },
  {
    title: "Our Vision",
    description:
      "To become the most loved modern fashion destination by blending quality, style innovation, and effortless online shopping experiences.",
    icon: FaEye,
  },
];

const whyChooseUs = [
  {
    title: "Premium Quality",
    description: "Durable fabrics, detailed finishing, and comfort-first tailoring in every piece.",
    icon: FaGem,
  },
  {
    title: "Affordable Pricing",
    description: "Fashion-forward looks at prices that fit daily wardrobes without compromise.",
    icon: FaTags,
  },
  {
    title: "Trendy Designs",
    description: "Fresh drops inspired by global streetwear and modern minimal silhouettes.",
    icon: FaTshirt,
  },
  {
    title: "Fast Delivery",
    description: "Reliable dispatch and quick delivery so your next outfit arrives right on time.",
    icon: FaShippingFast,
  },
];

const galleryImages = [
  { src: "/images/gallery1.jpg", fallback: imageFallbacks.gallery1, alt: "Model in minimalist beige outfit" },
  { src: "/images/gallery2.jpg", fallback: imageFallbacks.gallery2, alt: "Streetwear fashion portrait" },
  { src: "/images/gallery3.jpg", fallback: imageFallbacks.gallery3, alt: "Premium clothing rack display" },
  { src: "/images/gallery4.jpg", fallback: imageFallbacks.gallery4, alt: "Confident lifestyle fashion shot" },
];

function AboutPage() {
  const handleImageError = (event, fallback) => {
    if (event.currentTarget.src !== fallback) {
      event.currentTarget.src = fallback;
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-amber-100/70 via-rose-50/70 to-slate-100/80" />
        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 md:py-20 lg:grid-cols-2 lg:px-8">
          <div className="space-y-6">
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-white/80 px-4 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-600 shadow-sm">
              Modern Fashion House
            </span>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              About Swag
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-700 sm:text-lg">
              Discover your style with our unique and trendy collections.
            </p>
            <div>
              <Link
                to="/collection"
                className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-900/20 transition duration-300 hover:-translate-y-0.5 hover:bg-slate-800"
              >
                Shop Now
              </Link>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-amber-200/60 to-rose-200/40 blur-3xl" />
            <img
              src="/images/about-hero.jpg"
              alt="Fashion model representing Swag style"
              onError={(event) => handleImageError(event, imageFallbacks.hero)}
              className="relative h-[380px] w-full rounded-3xl object-cover shadow-2xl ring-1 ring-slate-200/70 sm:h-[460px]"
            />
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
        <div className="order-2 space-y-5 lg:order-1">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Our Brand Story</h2>
          <p className="text-slate-700 leading-relaxed">
            Swag started with one clear idea: style should feel effortless, wearable, and unapologetically confident.
            We design modern everyday fashion with a strong love for oversized t-shirts, clean fits, and comfort-led
            essentials that move with your lifestyle.
          </p>
          <p className="text-slate-700 leading-relaxed">
            From city-ready streetwear to relaxed daily staples, every collection is built to help you express your
            personality without sacrificing quality. At Swag, comfort is not basic; it is the foundation of confidence.
          </p>
        </div>
        <div className="order-1 lg:order-2">
          <img
            src="/images/brand-story.jpg"
            alt="Swag brand story fashion moment"
            onError={(event) => handleImageError(event, imageFallbacks.story)}
            className="h-[340px] w-full rounded-3xl object-cover shadow-xl ring-1 ring-slate-200/70 sm:h-[420px]"
          />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center justify-between gap-4">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Mission & Vision</h2>
          <FaRocket className="hidden text-3xl text-rose-400 md:block" />
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {missionVision.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
              >
                <div className="mb-4 inline-flex rounded-xl bg-rose-50 p-3 text-rose-500 transition group-hover:bg-rose-100">
                  <Icon className="text-xl" />
                </div>
                <h3 className="mb-2 text-xl font-semibold text-slate-900">{item.title}</h3>
                <p className="text-slate-700 leading-relaxed">{item.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="mb-8 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Why Choose Us</h2>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {whyChooseUs.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="mb-4 inline-flex rounded-xl bg-slate-100 p-3 text-slate-800">
                  <Icon className="text-lg" />
                </div>
                <h3 className="mb-2 text-lg font-semibold text-slate-900">{feature.title}</h3>
                <p className="text-sm leading-relaxed text-slate-600">{feature.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <h2 className="mb-8 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Style Gallery</h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {galleryImages.map((image, index) => (
            <div
              key={image.src}
              className={`group overflow-hidden rounded-2xl shadow-md ring-1 ring-slate-200 ${index === 0 ? "sm:col-span-2 lg:col-span-2" : ""}`}
            >
              <img
                src={image.src}
                alt={image.alt}
                onError={(event) => handleImageError(event, image.fallback)}
                className="h-72 w-full object-cover transition duration-500 group-hover:scale-110"
              />
            </div>
          ))}
        </div>
      </section>

      <section className="relative overflow-hidden py-16">
        <div className="absolute inset-0">
          <img
            src="/images/trust-banner.jpg"
            alt="Premium fashion trust statement banner"
            onError={(event) => handleImageError(event, imageFallbacks.trust)}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-slate-900/70" />
        </div>
        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Designed for Confidence, Trusted for Quality</h2>
          <p className="mt-4 text-base leading-relaxed text-slate-200 sm:text-lg">
            At Swag, every order is backed by our promise of premium craftsmanship, dependable service, and customer
            satisfaction. We are committed to helping you look sharp, feel comfortable, and define your own signature
            style every day.
          </p>
        </div>
      </section>
    </main>
  );
}

export default AboutPage;


