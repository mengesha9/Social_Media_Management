'use client';

import { fetchCollections } from '@/mutations/admin/collections/new/fetchCollections';
import {
  AgentCollectionItem,
  CharacterCollectionItem,
  CollectionData,
  CollectionSlug,
  ProcessCollectionItem,
  SheetData,
  UserCollectionItem,
} from '@/types/collection';
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useReducer,
} from 'react';

// Action types
type CollectionAction =
  | { type: 'SET_LOADING' }
  | {
      type: 'SET_COLLECTION_DATA';
      payload: {
        data: {
          users: UserCollectionItem[];
          processes: ProcessCollectionItem[];
          characters: CharacterCollectionItem[];
          agents: AgentCollectionItem[];
        };
      };
    }
  | { type: 'SET_ACTIVE_COLLECTION'; payload: { slug: CollectionSlug } };

type SheetAction =
  | { type: 'OPEN_SHEET'; payload: SheetData }
  | { type: 'CLOSE_SHEET' };

// Reducers
const collectionReducer = (
  state: CollectionData,
  action: CollectionAction
): CollectionData => {
  switch (action.type) {
    case 'SET_LOADING':
      return {
        ...state,
        isLoading: true,
      };
    case 'SET_COLLECTION_DATA':
      return {
        ...state,
        isLoading: false,
        data: {
          'user-collection': action.payload.data.users,
          'process-collection': action.payload.data.processes,
          'character-collection': action.payload.data.characters,
          'agent-collection': action.payload.data.agents,
        },
      };
    case 'SET_ACTIVE_COLLECTION':
      return {
        ...state,
        activeCollection: action.payload.slug,
      };
    default:
      return state;
  }
};

const sheetReducer = (state: SheetData, action: SheetAction): SheetData => {
  switch (action.type) {
    case 'OPEN_SHEET':
      return {
        data: action.payload.data,
        open: true,
        slug: action.payload.slug,
      };
    case 'CLOSE_SHEET':
      return {
        data: null,
        open: false,
        slug: null,
      };
    default:
      return state;
  }
};

interface CollectionContextType {
  // Collection Management
  collectionData: CollectionData;
  setActiveCollection: (slug: CollectionSlug) => void;

  // Sheet Management
  sheetData: SheetData;
  openSheet: (sheetInfo: SheetData) => void;
  closeSheet: () => void;
}

const CollectionContext = createContext<CollectionContextType>(
  {} as CollectionContextType
);

export const CollectionProvider = ({ children }: { children: ReactNode }) => {
  // Collection Management
  const [collectionData, dispatchCollection] = useReducer(collectionReducer, {
    activeCollection: 'user-collection',
    isLoading: true,
    data: {
      'user-collection': null,
      'character-collection': null,
      'agent-collection': null,
      'process-collection': null,
    },
  });

  // Sheet Management
  const [sheetData, dispatchSheet] = useReducer(sheetReducer, {
    data: null,
    open: false,
    slug: null,
  });

  useEffect(() => {
    // Set loading state
    dispatchCollection({ type: 'SET_LOADING' });

    // Fetch collections
    fetchCollections().then(({ data, error }) => {
      if (error) {
        console.error(error);
      }
      dispatchCollection({
        type: 'SET_COLLECTION_DATA',
        payload: { data },
      });
    });
  }, []);

  const openSheet = (sheetInfo: SheetData) => {
    dispatchSheet({
      type: 'OPEN_SHEET',
      payload: sheetInfo,
    });
  };

  const closeSheet = () => {
    dispatchSheet({ type: 'CLOSE_SHEET' });
  };

  const setActiveCollection = (slug: CollectionSlug) => {
    dispatchCollection({
      type: 'SET_ACTIVE_COLLECTION',
      payload: { slug },
    });
  };

  return (
    <CollectionContext.Provider
      value={{
        // Collection Management
        collectionData,
        setActiveCollection,

        // Sheet Management
        sheetData,
        openSheet,
        closeSheet,
      }}
    >
      {children}
    </CollectionContext.Provider>
  );
};

export function useCollection() {
  const context = useContext(CollectionContext);
  if (!context) {
    throw new Error('useCollection must be used within a CollectionProvider');
  }
  return context;
}
