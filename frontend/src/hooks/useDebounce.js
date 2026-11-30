import { useEffect, useState } from 'react';

// Custom hook that waits until the user stops typing before updating the value
export default function useDebounce(value, delay = 300) {

  // Store the delayed value
  const [debounced, setDebounced] = useState(value);

  // Run this effect whenever the value or delay changes
  useEffect(() => {

    // Wait for the specified time before updating the value
    const t = setTimeout(() => {
      setDebounced(value);
    }, delay);

    // Cancel the previous timer if the value changes before the delay ends
    return () => clearTimeout(t);

  }, [value, delay]);

  // Return the delayed value
  return debounced;
}