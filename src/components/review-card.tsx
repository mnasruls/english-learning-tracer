"use client";

import { useState, useTransition } from "react";
import { gradeWord } from "@/app/(app)/words/actions";
import { ListenButton } from "./listen-button";

type Props = {
  word: { id: number; word: string; meaning: string; example: string; due: string };
  grades: { grade: number; label: string }[];
};

export function ReviewCard({ word, grades }: Props) {
  const [shown, setShown] = useState(false);
  const [pending, start] = useTransition();
  return (
    <section className="card grid gap-5 text-center">
      <p className="text-3xl font-bold">{word.word}</p>
      <div>
        <ListenButton source={{ text: word.word }} />
      </div>
      {shown ? (
        <>
          <div className="grid gap-2 border-t border-line pt-5">
            <p className="text-xl">{word.meaning || "You did not save a meaning."}</p>
            {word.example && <p className="text-muted">{word.example}</p>}
          </div>
          <p className="font-bold">How well did you remember it?</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {grades.map(({ grade, label }) => (
              <button
                key={grade}
                className="btn-quiet"
                disabled={pending}
                onClick={() => start(() => gradeWord(word.id, word.due, grade))}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="text-muted">Say the meaning and make a sentence. Then check.</p>
          <button className="btn justify-self-center" onClick={() => setShown(true)}>
            Show the answer
          </button>
        </>
      )}
    </section>
  );
}
