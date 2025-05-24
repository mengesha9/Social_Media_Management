'use client';

import { useCollection } from '@/context/admin/collection-provider';
import { CollectionSlug } from '@/types/collection';
import { BookImage, Bot, BriefcaseConveyorBelt, Users } from 'lucide-react';

type Collection = {
  name: string;
  description: string;
  icon: React.ElementType;
  slug: CollectionSlug;
};

const collections: Collection[] = [
  {
    name: 'User Collection',
    description:
      'A collection of users who have been added to the Squib platform.',
    icon: Users,
    slug: 'user-collection',
  },
  {
    name: 'Process Collection',
    description:
      'A collection of processes that have been added to the Squib platform.',
    icon: BriefcaseConveyorBelt,
    slug: 'process-collection',
  },
  {
    name: 'Character Collection',
    description:
      'A collection of characters that have been added to the Squib platform.',
    icon: BookImage,
    slug: 'character-collection',
  },
  {
    name: 'Agent Collection',
    description:
      'A collection of agents that have been added to the Squib platform.',
    icon: Bot,
    slug: 'agent-collection',
  },
];

export default function CollectionNavigation() {
  const { collectionData, setActiveCollection } = useCollection();

  const activeCollection = collectionData.activeCollection;

  return (
    <div className="grid grid-cols-4 gap-4">
      {collections.map((collection, index) => {
        const isActive = activeCollection === collection.slug;

        return (
          <button
            key={index}
            className={`flex cursor-pointer flex-col gap-4 rounded-md border p-4 hover:shadow-sm ${
              isActive ? 'border-gray-300 shadow-sm' : 'border-gray-200'
            }`}
            onClick={() => {
              setActiveCollection(collection.slug);
            }}
          >
            <div className="flex w-fit items-center gap-2 rounded-md border border-gray-200 p-2">
              <collection.icon />
            </div>
            <div className="flex flex-col gap-1 text-left">
              <h3 className="text-lg font-medium">{collection.name}</h3>
              <p className="text-sm text-gray-500">{collection.description}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
