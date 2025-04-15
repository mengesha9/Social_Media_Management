"use client"

import React, { useEffect, useReducer, useRef, useState } from "react"
import { cn } from "@/utils/ui/utils"

// Define conversation data
const PREDEFINED_CONVERSATION = [
  {
    question: "What kind of messaging does Camden respond to best?",
    answer: "Camden scans quickly and skips fluff. He's sharp, so lead with a punchy insight or ROI stat. If your product has a slick UX and makes him feel like he's ahead of the curve, he'll lean in. Don't oversell - he'll see through it."
  },
  {
    question: "What kind of outreach is most likely to convert to a demo?",
    answer: "A cold pitch won't stick unless it's tailored. He's active on Twitter, so a smart reply or DM after he engages with a competitor's post can break the ice. Then hit him with a clean, GenZ style LinkedIn message that shows you've actually done your homework."
  },
  {
    question: "How can I use Camden's hobbies, interests and signals to convert Camden?",
    answer: "Tap into his love for small coffee shops and golf - offer high-end coffee beans as a gift or an invite to the next large golf event in town. Then connect it to a clear, data-backed value prop that matches with his no-fluff style."
  }
]

// Message type definition
interface Message {
  id: string
  text: string
  sender: 'user' | 'bot'
  timestamp: Date
}

// Component props
interface SectionChatProps {
  className?: string
}

// Define FSM states
type ChatStage = 
  | 'GREETING'
  | 'TYPING_QUESTION' 
  | 'LOADING_ANSWER' 
  | 'TYPING_ANSWER' 
  | 'TRANSITION' 
  | 'COMPLETE'

// Define state shape
interface ChatState {
  stage: ChatStage
  messages: Message[]
  currentPairIndex: number
  typingProgress: {
    text: string
    isComplete: boolean
  }
  showLoadingDots: boolean
}

// Define action types
type ChatAction =
  | { type: 'START_CONVERSATION' }
  | { type: 'START_TYPING_QUESTION'; pairIndex: number }
  | { type: 'UPDATE_TYPING_PROGRESS'; text: string }
  | { type: 'FINISH_TYPING'; text: string; sender: 'user' | 'bot' }
  | { type: 'START_LOADING_ANSWER' }
  | { type: 'START_TYPING_ANSWER' }
  | { type: 'MOVE_TO_TRANSITION' }
  | { type: 'ADVANCE_TO_NEXT_QUESTION' }
  | { type: 'COMPLETE_CONVERSATION' }

// Initial state
const initialState: ChatState = {
  stage: 'GREETING',
  messages: [
    {
      id: "initial-greeting",
      text: "What would you like to know about Camden Saylor?",
      sender: 'bot',
      timestamp: new Date(),
    }
  ],
  currentPairIndex: 0,
  typingProgress: {
    text: '',
    isComplete: true
  },
  showLoadingDots: false
}

// State reducer
function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case 'START_CONVERSATION':
      return {
        ...state,
        stage: 'TYPING_QUESTION',
        currentPairIndex: 0
      }
      
    case 'START_TYPING_QUESTION':
      return {
        ...state,
        stage: 'TYPING_QUESTION',
        currentPairIndex: action.pairIndex,
        typingProgress: {
          text: '',
          isComplete: false
        }
      }
      
    case 'UPDATE_TYPING_PROGRESS':
      return {
        ...state,
        typingProgress: {
          text: action.text,
          isComplete: false
        }
      }
      
    case 'FINISH_TYPING':
      const newMessage: Message = {
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        text: action.text,
        sender: action.sender,
        timestamp: new Date()
      }
      
      return {
        ...state,
        messages: [...state.messages, newMessage],
        typingProgress: {
          text: '',
          isComplete: true
        },
        stage: action.sender === 'user' ? 'LOADING_ANSWER' : 'TRANSITION'
      }
      
    case 'START_LOADING_ANSWER':
      return {
        ...state,
        stage: 'LOADING_ANSWER',
        showLoadingDots: true
      }
      
    case 'START_TYPING_ANSWER':
      return {
        ...state,
        stage: 'TYPING_ANSWER',
        showLoadingDots: false,
        typingProgress: {
          text: '',
          isComplete: false
        }
      }
      
    case 'MOVE_TO_TRANSITION':
      return {
        ...state,
        stage: 'TRANSITION'
      }
      
    case 'ADVANCE_TO_NEXT_QUESTION':
      const nextPairIndex = state.currentPairIndex + 1
      
      // If we've reached the end of conversation
      if (nextPairIndex >= PREDEFINED_CONVERSATION.length) {
        return {
          ...state,
          stage: 'COMPLETE'
        }
      }
      
      return {
        ...state,
        stage: 'TYPING_QUESTION',
        currentPairIndex: nextPairIndex
      }
      
    case 'COMPLETE_CONVERSATION':
      return {
        ...state,
        stage: 'COMPLETE'
      }
      
    default:
      return state
  }
}

const SectionChat: React.FC<SectionChatProps> = ({ className }) => {
  const [state, dispatch] = useReducer(chatReducer, initialState)
  const [userHasScrolled, setUserHasScrolled] = useState(false);
  const [isTouching, setIsTouching] = useState(false);
  
  // Refs for animation and DOM elements
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const animationFrameRef = useRef<number | null>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const lastScrollHeightRef = useRef<number>(0);
  const lastScrollTopRef = useRef<number>(0);
  const touchStartY = useRef<number | null>(null);
  
  // Handler for user scroll events
  const handleScroll = () => {
    if (scrollContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
      
      // If user has scrolled up (not at bottom), mark as user scrolled
      if (scrollTop + clientHeight < scrollHeight - 10) {
        setUserHasScrolled(true);
      } 
      // If user has scrolled to bottom, reset the flag
      else if (scrollTop + clientHeight >= scrollHeight - 10) {
        setUserHasScrolled(false);
      }
      
      // Store the current scroll position for reference
      lastScrollTopRef.current = scrollTop;
      lastScrollHeightRef.current = scrollHeight;
    }
  };

  // Handle wheel events to allow scroll propagation
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!scrollContainerRef.current) return;
    
    const isScrollingDown = e.deltaY > 0;
    const isScrollingUp = e.deltaY < 0;
    
    // Only prevent default if we're not at a boundary or scrolling away from a boundary
    if ((isAtScrollBoundary('down') && isScrollingDown) || (isAtScrollBoundary('up') && isScrollingUp)) {
      // Allow propagation to parent by not preventing default
      return;
    } else {
      // Prevent propagation only when scrolling within the chat container
      e.stopPropagation();
    }
  };

  // Helper function to determine if at boundaries (used across event handlers)
  const isAtScrollBoundary = (direction: 'up' | 'down'): boolean => {
    if (!scrollContainerRef.current) return false;
    
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    const isAtBottom = Math.abs(scrollTop + clientHeight - scrollHeight) < 2;
    const isAtTop = scrollTop <= 1;
    
    return (direction === 'up' && isAtTop) || (direction === 'down' && isAtBottom);
  };

  // Touch event handlers for mobile devices
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 1) {
      touchStartY.current = e.touches[0].clientY;
      setIsTouching(true);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!scrollContainerRef.current || touchStartY.current === null || !isTouching) return;
    
    const currentY = e.touches[0].clientY;
    const touchDeltaY = touchStartY.current - currentY;
    
    const isScrollingDown = touchDeltaY > 0;
    const isScrollingUp = touchDeltaY < 0;
    
    // Allow parent scrolling when at boundaries
    if ((isAtScrollBoundary('down') && isScrollingDown) || (isAtScrollBoundary('up') && isScrollingUp)) {
      // Allow default behavior for parent scrolling
      return;
    } else {
      // Prevent parent scrolling while staying within the container
      e.stopPropagation();
      // Don't prevent default here as it would stop the scrolling within the container
    }
  };

  // Prevent default browser behavior when touching the scroll container
  // This fixes iOS Safari overscroll issues
  const handleTouchMovePreventDefault = (e: TouchEvent) => {
    if (!scrollContainerRef.current || !isTouching) return;
    
    // Get touch information
    if (e.touches.length !== 1) return;
    const touchY = e.touches[0].clientY;
    const touchDeltaY = (touchStartY.current || 0) - touchY;
    const isScrollingDown = touchDeltaY > 0;
    const isScrollingUp = touchDeltaY < 0;
    
    // Only prevent default if we're not at boundaries or scrolling away from them
    if ((isAtScrollBoundary('down') && isScrollingDown) || (isAtScrollBoundary('up') && isScrollingUp)) {
      // At boundary and trying to scroll beyond - allow parent to scroll
      return;
    } else if ((isAtScrollBoundary('up') && isScrollingDown) || 
               (isAtScrollBoundary('down') && isScrollingUp) || 
               (!isAtScrollBoundary('up') && !isAtScrollBoundary('down'))) {
      // Within container bounds or scrolling away from boundaries
      // Prevent default to avoid iOS Safari overscroll behavior
      e.preventDefault();
    }
  };

  const handleTouchEnd = () => {
    touchStartY.current = null;
    setIsTouching(false);
  };

  // Set up event listeners with passive option for better performance
  useEffect(() => {
    const scrollContainer = scrollContainerRef.current;
    if (!scrollContainer) return;

    // Add event listeners with passive option
    const handleScrollPassive = () => handleScroll();
    
    scrollContainer.addEventListener('scroll', handleScrollPassive, { passive: true });
    
    // Add non-passive touchmove listener to prevent default when needed
    // This has to be done with addEventListener because React's onTouchMove is always passive
    scrollContainer.addEventListener('touchmove', handleTouchMovePreventDefault, { passive: false });
    
    // Debugging helper: report when scroll boundaries are reached
    // Uncomment during development if needed
    /* 
    const debugBoundaries = () => {
      if (isAtScrollBoundary('up')) {
        console.log('At top boundary');
      }
      if (isAtScrollBoundary('down')) {
        console.log('At bottom boundary');
      }
    };
    scrollContainer.addEventListener('scroll', debugBoundaries, { passive: true });
    */
    
    return () => {
      // Clean up event listeners
      scrollContainer.removeEventListener('scroll', handleScrollPassive);
      scrollContainer.removeEventListener('touchmove', handleTouchMovePreventDefault);
      // scrollContainer.removeEventListener('scroll', debugBoundaries);
    };
  }, [isTouching]);

  // Auto-scroll only when a new message first appears and user hasn't scrolled up
  useEffect(() => {
    // Only scroll if the container exists
    if (scrollContainerRef.current) {
      // Only auto-scroll if user hasn't manually scrolled up
      if (!userHasScrolled) {
        scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
      }
    }
  }, [state.messages, userHasScrolled]);
  
  // Scroll once when typing starts
  useEffect(() => {
    // Only scroll when typing begins and user hasn't manually scrolled up
    if (!state.typingProgress.isComplete && state.typingProgress.text.length === 1 && !userHasScrolled) {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
      }
    }
  }, [state.typingProgress, userHasScrolled]);

  // Clean up animations and timers on unmount
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
    }
  }, [])
  
  // Main state machine controller
  useEffect(() => {
    // Don't proceed if we've completed the conversation
    if (state.stage === 'COMPLETE') return
    
    // Handle each stage
    switch (state.stage) {
      case 'GREETING':
        // Start conversation after brief delay
        timerRef.current = setTimeout(() => {
          dispatch({ type: 'START_CONVERSATION' })
        }, 2000)
        break
        
      case 'TYPING_QUESTION':
        // Get the question text for the current pair
        const questionText = PREDEFINED_CONVERSATION[state.currentPairIndex].question
        
        // Start typing animation for question
        animateTyping(questionText, (completedText) => {
          dispatch({ type: 'FINISH_TYPING', text: completedText, sender: 'user' })
        })
        break
        
      case 'LOADING_ANSWER':
        // Show loading dots for a brief period
        timerRef.current = setTimeout(() => {
          dispatch({ type: 'START_TYPING_ANSWER' })
        }, 1500)
        break
        
      case 'TYPING_ANSWER':
        // Get the answer text for the current pair
        const answerText = PREDEFINED_CONVERSATION[state.currentPairIndex].answer
        
        // Start typing animation for answer
        animateTyping(answerText, (completedText) => {
          dispatch({ type: 'FINISH_TYPING', text: completedText, sender: 'bot' })
        })
        break
        
      case 'TRANSITION':
        // Wait briefly before moving to next question
        timerRef.current = setTimeout(() => {
          dispatch({ type: 'ADVANCE_TO_NEXT_QUESTION' })
        }, 2000)
        break
    }
  }, [state.stage, state.currentPairIndex])
  
  // Typing animation function using requestAnimationFrame
  const animateTyping = (
    text: string, 
    onComplete: (completedText: string) => void
  ) => {
    let lastTimestamp = 0
    let charIndex = 0
    const minDelay = 20 // Minimum delay between characters in ms
    const maxDelay = 40 // Maximum delay for variety
    
    // Start with first character
    dispatch({ type: 'UPDATE_TYPING_PROGRESS', text: text.charAt(0) })
    charIndex = 1
    
    const animate = (timestamp: number) => {
      // Control the typing speed with natural variation
      const elapsed = timestamp - lastTimestamp
      const delay = Math.floor(Math.random() * (maxDelay - minDelay)) + minDelay
      
      if (elapsed > delay) {
        lastTimestamp = timestamp
        
        if (charIndex < text.length) {
          // Update the typing progress with the next character
          dispatch({ 
            type: 'UPDATE_TYPING_PROGRESS', 
            text: text.substring(0, charIndex + 1) 
          })
          charIndex++
          animationFrameRef.current = requestAnimationFrame(animate)
        } else {
          // Typing is complete
          onComplete(text)
        }
      } else {
        // Not enough time has passed, continue animation
        animationFrameRef.current = requestAnimationFrame(animate)
      }
    }
    
    // Start the animation
    animationFrameRef.current = requestAnimationFrame(animate)
  }
  
  return (
    <div
      className={cn("relative z-10 w-full py-12 sm:py-16 md:py-24", className)}
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        {/* Single Card Container - Using Tailwind CSS isolation to prevent scroll bubbling */}
        <div className="relative mx-auto w-full max-w-2xl isolation-auto">
          <div className="m-2 w-full min-w-0">
            {/* Main chat container with fixed height */}
            <div className="h-[670px] w-full rounded-xl border bg-white/70 p-4 shadow-sm backdrop-blur-md sm:p-6 dark:bg-neutral-900/60">
              {/* Scrollable container without overscroll-contain to allow propagation */}
              <div 
                ref={scrollContainerRef}
                className="h-full w-full overflow-y-auto" 
                style={{
                  scrollbarWidth: "thin",
                  scrollbarColor: "rgba(156, 163, 175, 0.5) transparent",
                  msOverflowStyle: "auto"
                }}
                onWheel={handleWheel}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
              >
                {/* Flex container to push content to bottom */}
                <div className="flex h-full flex-col">
                  {/* Spacer to push messages to the bottom */}
                  <div className="flex-grow"></div>
                  
                  {/* Message container */}
                  <div className="flex flex-col space-y-4 p-1">
                    {/* Display completed messages in chronological order */}
                    {state.messages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex ${message.sender === 'user' ? "justify-end" : "justify-start"} opacity-100 transition-opacity duration-500`}
                      >
                        <div
                          className={`max-w-[80%] rounded-lg px-4 py-2 ${
                            message.sender === 'user'
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted"
                          }`}
                        >
                          <p>{message.text}</p>
                          <div
                            className={`mt-1 text-xs ${message.sender === 'user' ? "text-primary-foreground/70" : "text-muted-foreground"}`}
                          >
                            {message.timestamp.toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </div>
                      </div>
                    ))}
                    
                    {/* Show typing animation */}
                    {!state.typingProgress.isComplete && (
                      <div
                        className={`flex ${state.stage === 'TYPING_QUESTION' ? "justify-end" : "justify-start"} animate-fadeIn`}
                      >
                        <div
                          className={`max-w-[80%] rounded-lg px-4 py-2 ${
                            state.stage === 'TYPING_QUESTION'
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted"
                          }`}
                        >
                          <p>{state.typingProgress.text}<span className="inline-block animate-pulse">|</span></p>
                          <div
                            className={`mt-1 text-xs ${state.stage === 'TYPING_QUESTION' ? "text-primary-foreground/70" : "text-muted-foreground"}`}
                          >
                            {new Date().toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {/* Show loading dots */}
                    {state.showLoadingDots && (
                      <div className="flex justify-start">
                        <div className="flex items-center space-x-1.5 px-4 py-2">
                          <div className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40" style={{ animationDelay: "0ms", animationDuration: "1s" }}></div>
                          <div className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40" style={{ animationDelay: "200ms", animationDuration: "1s" }}></div>
                          <div className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40" style={{ animationDelay: "400ms", animationDuration: "1s" }}></div>
                        </div>
                      </div>
                    )}
                    
                    {/* Message end marker for auto-scrolling */}
                    <div ref={messagesEndRef} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default SectionChat
