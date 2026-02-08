import { cn } from "@/lib/utils";

interface LayeredPetProps {
  isStreaming?: boolean;
  className?: string;
  avatarUrl?: string | null;
}

export function LayeredPet({ isStreaming, className, avatarUrl }: LayeredPetProps) {
  // If custom avatar exists, use enhanced single-image animation
  if (avatarUrl) {
    return (
      <div className={cn("relative w-32 h-32", className)}>
        {/* Main avatar with breathing */}
        <div className="absolute inset-0 animate-pet-body-breathing">
          <div className={cn(
            "w-full h-full rounded-full overflow-hidden border-4 shadow-xl transition-all duration-300",
            isStreaming 
              ? "animate-border-glow border-primary/50" 
              : "border-primary/20"
          )}>
            <img
              src={avatarUrl}
              alt="Pet"
              className={cn(
                "w-full h-full object-cover",
                !isStreaming && "animate-pet-blink"
              )}
            />
          </div>
        </div>
        
        {/* Overlay effects for liveliness */}
        <div className={cn(
          "absolute inset-0 rounded-full pointer-events-none",
          isStreaming ? "animate-pet-talking-glow" : "animate-pet-idle-shimmer"
        )} />
      </div>
    );
  }

  // Layered SVG pet with independent body part animations
  return (
    <div className={cn("relative w-36 h-40", className)}>
      {/* Body - breathing animation */}
      <svg
        viewBox="0 0 100 120"
        className="absolute inset-0 w-full h-full"
      >
        {/* Tail - wagging independently */}
        <g className="origin-[75%_70%] animate-pet-tail">
          <ellipse
            cx="78"
            cy="75"
            rx="12"
            ry="6"
            fill="hsl(var(--primary))"
            opacity="0.9"
            transform="rotate(-30 78 75)"
          />
        </g>

        {/* Body - gentle breathing */}
        <g className="origin-center animate-pet-body-breathing">
          <ellipse
            cx="50"
            cy="70"
            rx="28"
            ry="24"
            fill="hsl(var(--primary))"
            className="drop-shadow-lg"
          />
          {/* Belly */}
          <ellipse
            cx="50"
            cy="74"
            rx="18"
            ry="14"
            fill="hsl(var(--primary-foreground))"
            opacity="0.3"
          />
        </g>

        {/* Left Arm - occasional movement */}
        <g className="origin-[35%_65%] animate-pet-left-arm">
          <ellipse
            cx="28"
            cy="72"
            rx="8"
            ry="12"
            fill="hsl(var(--primary))"
            transform="rotate(-15 28 72)"
          />
          {/* Paw */}
          <circle cx="24" cy="82" r="5" fill="hsl(var(--primary))" opacity="0.9" />
        </g>

        {/* Right Arm - different timing for naturalness */}
        <g className="origin-[65%_65%] animate-pet-right-arm">
          <ellipse
            cx="72"
            cy="72"
            rx="8"
            ry="12"
            fill="hsl(var(--primary))"
            transform="rotate(15 72 72)"
          />
          {/* Paw */}
          <circle cx="76" cy="82" r="5" fill="hsl(var(--primary))" opacity="0.9" />
        </g>

        {/* Left Ear - twitching */}
        <g className="origin-[38%_25%] animate-pet-left-ear">
          <ellipse
            cx="35"
            cy="22"
            rx="8"
            ry="14"
            fill="hsl(var(--primary))"
            transform="rotate(-20 35 22)"
          />
          <ellipse
            cx="35"
            cy="24"
            rx="4"
            ry="8"
            fill="hsl(var(--accent))"
            opacity="0.5"
            transform="rotate(-20 35 24)"
          />
        </g>

        {/* Right Ear - independent timing */}
        <g className="origin-[62%_25%] animate-pet-right-ear">
          <ellipse
            cx="65"
            cy="22"
            rx="8"
            ry="14"
            fill="hsl(var(--primary))"
            transform="rotate(20 65 22)"
          />
          <ellipse
            cx="65"
            cy="24"
            rx="4"
            ry="8"
            fill="hsl(var(--accent))"
            opacity="0.5"
            transform="rotate(20 65 24)"
          />
        </g>

        {/* Head - subtle tilting */}
        <g className="origin-[50%_40%] animate-pet-head-tilt">
          <circle
            cx="50"
            cy="40"
            r="22"
            fill="hsl(var(--primary))"
            className="drop-shadow-lg"
          />
          
          {/* Face area */}
          <ellipse
            cx="50"
            cy="45"
            rx="14"
            ry="10"
            fill="hsl(var(--primary-foreground))"
            opacity="0.2"
          />

          {/* Left Eye - blinking */}
          <g className="animate-pet-blink-left">
            <ellipse
              cx="42"
              cy="38"
              rx="5"
              ry="6"
              fill="white"
            />
            <circle cx="43" cy="38" r="3" fill="hsl(var(--foreground))" />
            <circle cx="44" cy="37" r="1" fill="white" />
          </g>

          {/* Right Eye - slightly different timing */}
          <g className="animate-pet-blink-right">
            <ellipse
              cx="58"
              cy="38"
              rx="5"
              ry="6"
              fill="white"
            />
            <circle cx="57" cy="38" r="3" fill="hsl(var(--foreground))" />
            <circle cx="56" cy="37" r="1" fill="white" />
          </g>

          {/* Nose */}
          <ellipse
            cx="50"
            cy="46"
            rx="3"
            ry="2"
            fill="hsl(var(--accent))"
            opacity="0.8"
          />

          {/* Mouth - subtle movement */}
          <g className={cn(
            isStreaming ? "animate-pet-mouth-talking" : "animate-pet-mouth-idle"
          )}>
            <path
              d="M 46 50 Q 50 53 54 50"
              stroke="hsl(var(--foreground))"
              strokeWidth="1.5"
              fill="none"
              opacity="0.6"
            />
          </g>

          {/* Blush marks */}
          <circle cx="36" cy="44" r="3" fill="hsl(var(--accent))" opacity="0.3" />
          <circle cx="64" cy="44" r="3" fill="hsl(var(--accent))" opacity="0.3" />
        </g>

        {/* Feet */}
        <ellipse cx="38" cy="92" rx="10" ry="6" fill="hsl(var(--primary))" opacity="0.95" />
        <ellipse cx="62" cy="92" rx="10" ry="6" fill="hsl(var(--primary))" opacity="0.95" />
      </svg>

      {/* Glow effect when streaming */}
      {isStreaming && (
        <div className="absolute inset-0 rounded-full animate-pet-talking-glow opacity-50 pointer-events-none" />
      )}
    </div>
  );
}
