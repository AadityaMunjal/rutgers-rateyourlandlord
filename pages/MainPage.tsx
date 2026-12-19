
import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import LandlordCard from '../components/LandlordCard';
import type { Landlord } from '../types';
import BrandLogo from '../components/BrandLogo';
import { siteConfig } from '../siteConfig';

const MainPage: React.FC = () => {
  const { landlords, loading, deleteLandlord } = useData();
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [deletingLandlordId, setDeletingLandlordId] = useState<string | null>(null);

  const filteredLandlords = useMemo(() => {
    if (!searchTerm.trim()) return landlords;
    const term = searchTerm.toLowerCase();
    return landlords.filter(landlord => {
      if (landlord.name.toLowerCase().includes(term)) return true;
      return !!landlord.addresses?.some(a => a.toLowerCase().includes(term));
    });
  }, [searchTerm, landlords]);

  const handleAddLandlordClick = () => {
    navigate(user ? '/add-landlord' : '/login', user ? undefined : { state: { from: '/add-landlord' } });
  };

  const handleDeleteLandlord = async (landlord: Landlord) => {
    if (deletingLandlordId !== null) return;
    if (!window.confirm(`Are you sure you want to delete ${landlord.name}?`)) return;
    setDeletingLandlordId(landlord.id);
    try {
      await deleteLandlord(landlord.id);
    } catch (error) {
      console.error('Failed to delete landlord:', error);
      window.alert('Could not delete this landlord. Please try again.');
    } finally {
      setDeletingLandlordId(null);
    }
  };

  return (
    <div>
      {/* Hero Section */}
      <div className="hero">
        <div className="hero__content">
          <BrandLogo variant="homepage" className="hero__logo" />
          <p className="hero__subtitle">{siteConfig.site.tagline}</p>

          <div className="hero__search-wrap">
            <div className="hero__search-box">
              <div className="hero__search-icon">
                <svg xmlns="http://www.w3.org/2000/svg" style={{ width: '1.5rem', height: '1.5rem' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Search by landlord name, address, or review content..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="hero__search-input"
              />
            </div>

            <div className="hero__add-cta">
              <span className="hero__add-cta-label">Can't find your landlord?</span>
              <button onClick={handleAddLandlordClick} className="hero__add-cta-btn">
                Add them now
                <svg xmlns="http://www.w3.org/2000/svg" style={{ width: '1rem', height: '1rem' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Content Section */}
      <div className="content-section">
        {loading ? (
          <div className="spinner-center">
            <div className="spinner"></div>
          </div>
        ) : (
          <div className="landlord-grid">
            {filteredLandlords.length > 0 ? (
              filteredLandlords.map((landlord: Landlord) => (
                <LandlordCard
                  key={landlord.id}
                  landlord={landlord}
                  onDelete={isAdmin ? () => handleDeleteLandlord(landlord) : undefined}
                  deleting={deletingLandlordId === landlord.id}
                  averageRating={landlord.stats?.avg_landlord_rating ?? null}
                  reviewCount={landlord.stats?.review_count ?? 0}
                  wouldRentAgainPct={landlord.stats?.would_rent_again_pct ?? null}
                  avgMaintenance={landlord.stats?.avg_building_rating ?? null}
                />
              ))
            ) : (
              <div className="landlord-grid__empty">
                <div className="l
                  andlord-grid__empty-emoji">🏚️</div>
                <h3 className="landlord-grid__empty-title">No landlords found</h3>
                <p className="landlord-grid__empty-desc">
                  {searchTerm
                    ? `We couldn't find any landlords matching "${searchTerm}"`
                    : 'No landlords have been added yet.'}
                </p>
                <button onClick={handleAddLandlordClick} className="btn btn-primary">
                  Add a New Landlord
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default MainPage;
