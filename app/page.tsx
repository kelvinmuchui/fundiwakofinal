import Link from "next/link";
import ServiceCard from "./components/ServiceCard";
import TestimonialCard from "./components/TestimonialCard";
import SearchBar from "./components/SearchBar";
import { getServices, getTestimonials } from "../lib/services";
import heroBanner from "./FundiWako Skills Hero Banner.png";
import { BadgeCheck, BriefcaseBusiness, GraduationCap, Handshake, Star } from "lucide-react";
import { getCollection } from "../lib/db";
import type { Document, ObjectId } from "mongodb";
import { connection } from "next/server";

export default async function Home() {
  await connection();
  const services = await getServices();
  const testimonials = await getTestimonials();
  type FundiSummary = Document & {
    _id: ObjectId;
    name: string;
    skill?: string;
    location?: string;
    photoURL?: string;
    rating?: number;
    jobsCompleted?: number;
  };
  const usersCollection = await getCollection<FundiSummary>("users");
  const bookingsCollection = await getCollection("bookings");
  const ratingsCollection = await getCollection("ratings");
  const [verifiedFundis, happyCustomers, ratingSummary, featuredFundis] = await Promise.all([
    usersCollection.countDocuments({ role: "fundi", isVerified: true }),
    bookingsCollection.countDocuments({ status: "completed" }),
    ratingsCollection.aggregate<{ average: number }>([
      { $group: { _id: null, average: { $avg: "$rating" } } },
    ]).next(),
    usersCollection.find(
      { role: "fundi", isVerified: true },
      { projection: { name: 1, skill: 1, location: 1, photoURL: 1, rating: 1, jobsCompleted: 1 } },
    ).sort({ rating: -1, jobsCompleted: -1 }).limit(3).toArray(),
  ]);
  const averageRating = ratingSummary?.average ? ratingSummary.average.toFixed(1) : "New";

  return (
    <div className="flex flex-col min-h-screen">
      <section
        className="relative isolate flex min-h-[560px] items-center overflow-hidden bg-secondary-950 text-white md:min-h-[590px]"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-20 bg-no-repeat md:left-auto md:w-[64%]"
          style={{
            backgroundImage: `url("${heroBanner.src}")`,
            backgroundSize: "auto 170%",
            backgroundPosition: "right 64%",
          }}
        />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-secondary-950 via-secondary-950/95 to-secondary-950/35 md:from-secondary-950 md:via-secondary-950/90 md:to-secondary-950/10" />

        <div className="container-max relative z-10 w-full px-4 py-12 sm:px-6 lg:px-8">
          <div className="max-w-3xl md:max-w-[66%]">
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-white/90 backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-primary-400" />
              Kenya&apos;s skilled talent marketplace
            </span>
            <h1 className="mb-3 max-w-2xl font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">
              Find Trusted <span className="text-primary-400">Fundis Near You</span>
            </h1>
            <p className="mb-2 font-heading text-lg font-bold text-white sm:text-xl">
              Your Skills. <span className="text-primary-300">Real Opportunities.</span>
            </p>
            <p className="mb-6 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
              Connect with verified fundis, find skilled professionals, and grow your career or business across Kenya.
            </p>
            <div className="relative z-20 max-w-3xl">
              <SearchBar />
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-3 text-xs font-medium text-white/85 sm:text-sm">
              <span className="inline-flex items-center gap-2"><BadgeCheck size={17} className="text-primary-300" /> Find verified fundis</span>
              <span className="inline-flex items-center gap-2"><Handshake size={17} className="text-primary-300" /> Book and hire easily</span>
              <span className="inline-flex items-center gap-2"><Star size={16} className="text-primary-300" /> Rate and review</span>
              <Link href="/internship" className="inline-flex items-center gap-2 transition-colors hover:text-primary-300">
                <GraduationCap size={17} className="text-primary-300" /> Jobs and internships
              </Link>
              <Link href="/become-a-fundi" className="inline-flex items-center gap-2 transition-colors hover:text-primary-300">
                <BriefcaseBusiness size={16} className="text-primary-300" /> Grow your skills
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="FundiWako marketplace statistics" className="bg-primary-500 text-white">
        <div className="container-max grid grid-cols-1 divide-y divide-white/25 px-4 sm:grid-cols-2 sm:divide-y-0 sm:px-6 lg:grid-cols-4 lg:divide-x lg:px-8">
          <div className="flex items-center justify-center gap-3 py-4 sm:py-5">
            <BadgeCheck size={25} aria-hidden="true" />
            <div>
              <p className="font-heading text-2xl font-extrabold leading-none">{verifiedFundis.toLocaleString()}+</p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-white/90 sm:text-xs">Verified Fundis</p>
            </div>
          </div>
          <div className="flex items-center justify-center gap-3 py-4 sm:py-5">
            <Handshake size={25} aria-hidden="true" />
            <div>
              <p className="font-heading text-2xl font-extrabold leading-none">{happyCustomers.toLocaleString()}+</p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-white/90 sm:text-xs">Happy Customers</p>
            </div>
          </div>
          <div className="flex items-center justify-center gap-3 py-4 sm:py-5">
            <Star size={25} aria-hidden="true" />
            <div>
              <p className="font-heading text-2xl font-extrabold leading-none">{averageRating}/5</p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-white/90 sm:text-xs">Average Rating</p>
            </div>
          </div>
          <div className="flex items-center justify-center py-4 sm:py-5">
            <Link
              href="/become-a-fundi"
              className="inline-flex items-center gap-2 rounded-full bg-secondary-950 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-secondary-800"
            >
              Join FundiWako Today <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      <section id="services" className="bg-neutral-50 section-padding">
        <div className="container-max">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-heading font-bold text-secondary-500 mb-4">
              Explore Our Services
            </h2>
            <p className="text-neutral-500 max-w-2xl mx-auto">
              From quick fixes to major renovations, find the right professional for any job.
              All our fundis are vetted for quality and reliability.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {services.map((service, index) => (
              <ServiceCard key={index} {...service} />
            ))}
          </div>

          <div className="text-center mt-12">
            <Link href="/search" className="btn-secondary">
              View All Services
            </Link>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="bg-white section-padding">
        <div className="container-max">
          <div className="flex flex-col lg:flex-row items-center gap-16">
            <div className="lg:w-1/2">
              <h2 className="text-3xl md:text-4xl font-heading font-bold text-secondary-500 mb-6">
                How FundiWako Works
              </h2>
              <p className="text-neutral-500 mb-10 text-lg">
                Getting your home repairs and projects done has never been easier.
                Our platform streamlines the entire process from search to payment.
              </p>

              <div className="space-y-6">
                <div className="group flex gap-5 p-4 rounded-2xl hover:bg-primary-50/50 transition-all duration-300 border border-transparent hover:border-primary-100">
                  <div className="shrink-0 w-14 h-14 rounded-2xl bg-white shadow-md flex items-center justify-center text-primary-500 font-bold text-2xl group-hover:bg-primary-500 group-hover:text-white transition-all transform group-hover:rotate-6">
                    1
                  </div>
                  <div>
                    <h4 className="text-xl font-heading font-bold text-secondary-500 mb-2">Search & Compare</h4>
                    <p className="text-neutral-500">Tell us what you need. View profiles, reviews, and past work of qualified fundis near you.</p>
                  </div>
                </div>

                <div className="group flex gap-5 p-4 rounded-2xl hover:bg-primary-50/50 transition-all duration-300 border border-transparent hover:border-primary-100">
                  <div className="shrink-0 w-14 h-14 rounded-2xl bg-white shadow-md flex items-center justify-center text-primary-500 font-bold text-2xl group-hover:bg-primary-500 group-hover:text-white transition-all transform group-hover:-rotate-6">
                    2
                  </div>
                  <div>
                    <h4 className="text-xl font-heading font-bold text-secondary-500 mb-2">Book & Connect</h4>
                    <p className="text-neutral-500">Request a quote or book directly. Chat with your chosen artisan to discuss project details.</p>
                  </div>
                </div>

                <div className="group flex gap-5 p-4 rounded-2xl hover:bg-primary-50/50 transition-all duration-300 border border-transparent hover:border-primary-100">
                  <div className="shrink-0 w-14 h-14 rounded-2xl bg-white shadow-md flex items-center justify-center text-primary-500 font-bold text-2xl group-hover:bg-primary-500 group-hover:text-white transition-all transform group-hover:rotate-6">
                    3
                  </div>
                  <div>
                    <h4 className="text-xl font-heading font-bold text-secondary-500 mb-2">Get it Done</h4>
                    <p className="text-neutral-500">The fundi completes the job. Pay securely through escrow, confirm the work, and leave a review.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:w-1/2 relative w-full aspect-square md:aspect-4/3 lg:aspect-auto mt-10 lg:mt-0">
              <div className="absolute inset-0 bg-primary-100 rounded-[3rem] transform rotate-3" />
              <div className="absolute inset-0 gradient-secondary rounded-[3rem] transform -rotate-2 overflow-hidden flex items-center justify-center shadow-2xl">
                <div
                  className="h-full w-full bg-cover bg-center opacity-40 mix-blend-overlay"
                  style={{ backgroundImage: `url("${heroBanner.src}")` }}
                />
                <div className="absolute text-center px-10">
                  <h3 className="text-3xl font-heading font-bold text-white mb-2">Quality guaranteed</h3>
                  <p className="text-white/80">Every fundi undergoes a strict vetting process.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="verified-fundis" className="bg-white section-padding">
        <div className="container-max">
          <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="mb-2 text-sm font-bold uppercase tracking-[0.2em] text-primary-500">Verified professionals</p>
              <h2 className="font-heading text-3xl font-bold text-secondary-500 md:text-4xl">Meet trusted fundis</h2>
            </div>
            <Link href="/search" className="btn-secondary w-fit">Browse all fundis</Link>
          </div>
          {featuredFundis.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {featuredFundis.map((fundi) => (
                <article key={fundi._id.toString()} className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
                  <div className="mb-4 flex items-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary-100 font-heading text-lg font-bold text-secondary-700">
                      {fundi.name?.charAt(0)?.toUpperCase() || "F"}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate font-heading font-bold text-secondary-700">{fundi.name}</h3>
                      <p className="truncate text-sm text-neutral-500">{fundi.skill || "Professional fundi"}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="inline-flex items-center gap-1 font-semibold text-secondary-700">
                      <BadgeCheck size={16} className="text-primary-500" /> Verified
                    </span>
                    <span className="text-neutral-500">{fundi.location || "Kenya"}</span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-8 text-center text-neutral-500">
              Verified fundi profiles will appear here as verification approvals are completed.
            </div>
          )}
        </div>
      </section>

      <section id="testimonials" className="bg-neutral-50 section-padding">
        <div className="container-max">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-heading font-bold text-secondary-500 mb-4">
              Don&apos;t Just Take Our Word For It
            </h2>
            <p className="text-neutral-500 max-w-2xl mx-auto">
              Read what thousands of happy Kenyans have to say about the fundis they found on our platform.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {testimonials.map((testimonial, index) => (
              <TestimonialCard key={index} {...testimonial} />
            ))}
          </div>
        </div>
      </section>

      <section id="cta" className="relative py-24 overflow-hidden">
        <div className="absolute inset-0 gradient-primary" />
        <div className="absolute inset-0 bg-hero-pattern opacity-10 mix-blend-overlay" />

        <div className="container-max relative z-10 text-center px-4">
          <h2 className="text-3xl md:text-5xl font-heading font-bold text-white mb-6">
            Are You a Skilled Artisan?
          </h2>
          <p className="text-white/90 text-lg md:text-xl max-w-2xl mx-auto mb-10">
            Join thousands of fundis making a great living on FundiWako.
            Get access to more customers, manage your bookings, and grow your business.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <Link href="/become-a-fundi" className="btn-white">
              Apply to be a Fundi
            </Link>
            <Link href="/hire-fundis" className="inline-flex items-center justify-center px-6 py-3 rounded-xl font-heading font-semibold text-white border-2 border-white hover:bg-white hover:text-primary-500 transition-all duration-300">
              Learn More
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
