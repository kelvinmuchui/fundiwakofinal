'use client';

import { useState } from "react";

const posts = [
  {
    id: 'choose-right-fundi',
    title: 'How to choose the right fundi for your home project',
    description: 'A simple guide to compare artisans, reviews, and hourly rates before you hire.',
    content:
      'Start by checking the fundi’s verification badge, TVET certification, and past portfolio photos. Compare at least two quotes, read verified client reviews, and confirm the expected timeline before funding escrow.',
  },
  {
    id: 'hiring-plumber',
    title: 'What to ask before hiring a plumber',
    description: 'Five questions to ask that help you avoid delays and hidden costs.',
    content:
      'Ask whether materials are included in the quote, how long the repair will take, whether there is a workmanship warranty, and if they have handled similar pipework or solar installations in your area.',
  },
  {
    id: 'mpesa-escrow',
    title: 'Safe payments with M-Pesa escrow',
    description: 'Why escrow protects both customers and fundis during service delivery.',
    content:
      'With FundiWako escrow, your payment is held securely when a booking is accepted and is only released to the fundi after you confirm the job is completed satisfactorily.',
  },
];

export default function BlogPage() {
  const [activePost, setActivePost] = useState<(typeof posts)[number] | null>(null);

  return (
    <div className="min-h-screen bg-slate-50 py-24">
      <div className="container-max px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-14">
          <p className="text-sm uppercase tracking-[0.35em] text-primary-500 mb-3">Insights & Stories</p>
          <h1 className="text-4xl md:text-5xl font-heading font-bold text-slate-900 mb-4">
            Learn how to get the best work done in Kenya.
          </h1>
          <p className="text-base text-slate-600">
            Read practical advice on hiring artisans, managing household repairs, and using FundiWako with confidence.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {posts.map((post) => (
            <div key={post.id} className="rounded-[2rem] bg-white p-8 shadow-sm border border-slate-200 flex flex-col">
              <h2 className="text-xl font-semibold text-slate-900 mb-3">{post.title}</h2>
              <p className="text-slate-600 mb-6 flex-1">{post.description}</p>
              <button
                type="button"
                onClick={() => setActivePost(post)}
                className="w-fit text-primary-600 hover:text-primary-700 font-semibold"
              >
                Read more →
              </button>
            </div>
          ))}
        </div>

        {activePost && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
            onClick={() => setActivePost(null)}
          >
            <div
              className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-8 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-2xl font-bold text-slate-900">{activePost.title}</h2>
                <button
                  type="button"
                  onClick={() => setActivePost(null)}
                  className="rounded-lg px-2.5 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  aria-label="Close article"
                >
                  ✕
                </button>
              </div>
              <p className="mt-4 text-sm font-medium text-slate-500">{activePost.description}</p>
              <p className="mt-4 text-base leading-relaxed text-slate-700">{activePost.content}</p>
              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => setActivePost(null)}
                  className="rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
