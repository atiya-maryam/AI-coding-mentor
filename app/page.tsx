"use client";

import React, { useState } from "react";
import LearnerSetup from "@/components/LearnerSetup";
import ChatInterface from "@/components/ChatInterface";
import { LearnerProfile } from "@/lib/types";

export default function Home() {
  const [profile, setProfile] = useState<LearnerProfile | null>(null);

  const handleStart = (newProfile: LearnerProfile) => {
    setProfile(newProfile);
  };

  const handleResetProfile = () => {
    setProfile(null);
  };

  return (
    <main className="flex-1 flex flex-col justify-center">
      {!profile ? (
        <LearnerSetup onStart={handleStart} initialProfile={profile} />
      ) : (
        <ChatInterface profile={profile} onResetProfile={handleResetProfile} />
      )}
    </main>
  );
}
