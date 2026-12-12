'use client';

import { useEffect, useState, useRef } from 'react';
import {
  ArrowLeftOutlined,
  SearchOutlined,
  // UploadOutlined, // needed when the 'Upload your design' button is restored
} from '@ant-design/icons';
import Image from 'next/image';
// import Button from '@/components/common/Button'; // needed when the 'Upload your design' button is restored
import Link from 'next/link';
import { CakeDetailSheet } from '@/components/library/CakeDetailSheet';
import { CakeCustomizationSheet } from '@/components/library/CakeCustomizationSheet';

import { productApi } from '../../lib/services/api/product.api';
import { categoryApi } from '../../lib/services/api/category.api';
import { Product } from '../../types/product';
import { Category } from '../../types/category';
import { getProductPriceLabel } from '../../lib/utils/product';

export default function LibraryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCake, setSelectedCake] = useState<Product | null>(null);
  const [isDetailSheetOpen, setIsDetailSheetOpen] = useState(false);
  const [isCustomizationSheetOpen, setIsCustomizationSheetOpen] =
    useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [productRes, categoryRes] = await Promise.all([
          productApi.getAll(),
          categoryApi.getAll(),
        ]);
        setProducts(productRes.data ?? []);
        setCategories(categoryRes.data ?? []);
      } catch (error) {
        console.error('Failed to fetch library data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  useEffect(() => {
    if (isSearchOpen) searchInputRef.current?.focus();
  }, [isSearchOpen]);

  const filteredCakes = products
    .filter((cake) => {
      if (activeCategory === 'All') return true;
      if (cake.categoryList && cake.categoryList.length > 0) {
        return cake.categoryList.includes(activeCategory);
      }
      return cake.category === activeCategory;
    })
    .filter((cake) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      return (
        cake.name.toLowerCase().includes(q) ||
        (cake.description?.toLowerCase().includes(q) ?? false)
      );
    });

  const openDetails = (cake: Product) => {
    setSelectedCake(cake);
    setIsDetailSheetOpen(true);
  };

  const hasEmptyCategory = categories.some(
    (cat) =>
      !products.some((cake) =>
        cake.categoryList && cake.categoryList.length > 0
          ? cake.categoryList.includes(cat._id)
          : cake.category === cat._id
      )
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 || activeCategory !== 'All';
  const shouldShowEmptyState = !isLoading && filteredCakes.length === 0;

  return (
    <div className='bg-white min-h-screen pb-8'>
      {/* Sticky header + categories */}
      <div className='sticky top-0 z-30 bg-white'>
        {/* Header */}
        <header className='relative flex items-center justify-center px-6 pt-12 pb-4'>
          <Link
            href='/'
            className='absolute left-6 z-10 text-black! hover:text-[#751414]!'
          >
            <ArrowLeftOutlined className='text-xl' />
          </Link>

          {isSearchOpen ? (
            <div className='w-full mx-8 flex items-center gap-2'>
              <div className='relative flex flex-1 items-center rounded-xl bg-[#F0F2F5] focus-within:ring-2 focus-within:ring-[#923a3a]/30'>
                <SearchOutlined className='absolute left-4 text-lg text-gray-400 pointer-events-none' />
                <input
                  ref={searchInputRef}
                  type='search'
                  placeholder='Search cakes by name or description...'
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onBlur={() => {
                    if (!searchQuery.trim()) setIsSearchOpen(false);
                  }}
                  className='w-full flex-1 py-2.5 pl-11 pr-10 rounded-xl bg-transparent font-["Epilogue"] text-base placeholder:text-gray-500 focus:outline-none'
                  aria-label='Search cakes'
                />
                <button
                  type='button'
                  onClick={() => {
                    setIsSearchOpen(false);
                    setSearchQuery('');
                  }}
                  className='absolute right-3 p-1.5 rounded-full hover:bg-gray-200 text-gray-500 font-medium'
                  aria-label='Close search'
                >
                  ✕
                </button>
              </div>
            </div>
          ) : (
            <h1 className="font-['Epilogue'] font-extrabold tracking-tight text-gray-900 text-base sm:text-xl md:text-2xl lg:text-3xl truncate max-w-[70%] text-center translate-y-1 md:translate-y-2">
              ZamZam Bun Studio
            </h1>
          )}

          {!isSearchOpen && (
            <div className='absolute right-6 flex items-center gap-1'>
              {/* TODO: "Upload your design" button hidden for now
              <Button
                href='/custom-cake'
                className='py-1.5! px-3! text-xs! sm:text-sm! shadow-md! whitespace-nowrap hover:translate-y-0!'
              >
                <UploadOutlined className='text-base sm:mr-1.5 sm:text-sm' />
                <span className='sr-only sm:not-sr-only'>
                  Upload your design
                </span>
              </Button>
              */}
              <button
                type='button'
                onClick={() => setIsSearchOpen(true)}
                className='p-2 rounded-full hover:bg-gray-100 text-gray-700 hover:text-[#751414]'
                aria-label='Open search'
              >
                <SearchOutlined className='text-xl' />
              </button>
            </div>
          )}
        </header>

        {/* Categories */}
        {isLoading ? (
          <div className='flex gap-3 px-6 py-4 overflow-x-auto no-scrollbar'>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className='h-9 w-20 rounded-xl shimmer' />
            ))}
          </div>
        ) : (
          !hasEmptyCategory && (
            <div className='flex gap-3 px-6 py-4 overflow-x-auto no-scrollbar'>
              {['All', ...categories].map((cat) => {
                const catId = typeof cat === 'string' ? 'All' : cat._id;
                const label = typeof cat === 'string' ? cat : cat.name;
                const isActive = activeCategory === catId;

                return (
                  <button
                    key={catId}
                    onClick={() => setActiveCategory(catId)}
                    className={`px-5 py-2 rounded-xl font-bold text-sm whitespace-nowrap transition-all ${
                      isActive ? 'bg-[#923a3a] text-white!' : 'bg-[#F0F2F5]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )
        )}
      </div>

      {/* Cake Grid */}
      <div className='grid grid-cols-2 gap-4 px-6 mt-4'>
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className='flex flex-col gap-2'>
              <div className='aspect-4/5 rounded-4xl shimmer' />
              <div className='h-4 w-3/4 rounded shimmer' />
              <div className='h-4 w-1/2 rounded shimmer' />
            </div>
          ))
        ) : shouldShowEmptyState ? (
          <p className='col-span-2 py-8 text-center font-["Epilogue"] text-gray-500'>
            {hasActiveFilters ? 'No cakes match your search.' : 'No cakes yet.'}
          </p>
        ) : (
          filteredCakes.map((cake) => (
            <CakeItem
              key={cake._id}
              image={cake.images?.[0]}
              name={cake.name}
              price={getProductPriceLabel(cake)}
              onOpen={() => openDetails(cake)}
            />
          ))
        )}
      </div>

      <CakeDetailSheet
        isOpen={isDetailSheetOpen}
        onClose={() => setIsDetailSheetOpen(false)}
        cake={selectedCake}
        onAddClick={() => setIsCustomizationSheetOpen(true)}
        priceLabel={selectedCake ? getProductPriceLabel(selectedCake) : ''}
      />

      <CakeCustomizationSheet
        isOpen={isCustomizationSheetOpen}
        onClose={() => setIsCustomizationSheetOpen(false)}
        cake={selectedCake}
      />
    </div>
  );
}

function CakeItem({
  image,
  name,
  price,
  onOpen,
}: {
  image: string | undefined;
  name: string;
  price: string;
  onOpen: () => void;
}) {
  return (
    <div className='flex flex-col gap-2'>
      <div
        role='button'
        tabIndex={0}
        aria-label={`View ${name}`}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen();
          }
        }}
        className='relative aspect-4/5 rounded-4xl overflow-hidden cursor-pointer'
      >
        {image && (
          <Image
            src={image}
            alt={name}
            fill
            className='object-cover'
            sizes='(max-width: 768px) 50vw, 33vw'
            loading='eager'
          />
        )}
      </div>

      <div className='flex items-center justify-between gap-2'>
        <div onClick={onOpen} className='min-w-0 flex-1 cursor-pointer'>
          <h3 className="font-['Epilogue'] font-bold text-sm text-black! wrap-break-word">
            {name}
          </h3>
          <p className="font-['Epilogue'] text-[#923a3a] font-semibold text-sm">
            {price}
          </p>
        </div>

        <button
          type='button'
          onClick={onOpen}
          aria-label={`Order ${name} now`}
          className="shrink-0 whitespace-nowrap px-2.5 py-2 rounded-xl border border-[#923a3a] bg-white font-['Epilogue'] font-bold text-xs text-[#923a3a] transition-transform hover:bg-[#fffafa] active:scale-[0.98]"
        >
          Order Now
        </button>
      </div>
    </div>
  );
}
