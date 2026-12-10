(function () {
  'use strict';

  const SHOPIFY_DOMAIN = 'aceiilab-polska-k5irssvy.myshopify.com';
  const STOREFRONT_ACCESS_TOKEN = 'f50a24157a4949ce8c4bf424a51dc2d4';
  const API_ENDPOINT = 'https://' + SHOPIFY_DOMAIN + '/api/2026-10/graphql.json';
  const SHOWCASE_VIDEO_URL = 'https://cdn.shopify.com/videos/c/o/v/aec4c41268c345ba9a60037fb0b22fb5.mp4';
  const CART_STORAGE_KEY = 'aceiilab-cart-id';

  const shopGrid = document.getElementById('shop-grid');
  const accessoriesGrid = document.getElementById('shop-accessories-grid');
  const accessoriesSection = document.getElementById('shop-accessories-section');
  const shopBundlesSection = document.getElementById('shop-bundles-section');
  const shopBundlesContent = document.getElementById('shop-bundles-content');
  const shopStatus = document.getElementById('shop-status');
  const accessoriesPreviousButton = document.getElementById('shop-accessories-prev');
  const accessoriesNextButton = document.getElementById('shop-accessories-next');
  const productDialog = document.getElementById('shop-product-dialog');
  const dialogContent = document.getElementById('shop-dialog-content');
  const dialogHeader = dialogContent && dialogContent.querySelector('.shop-dialog-header');
  const dialogCloseButton = productDialog && productDialog.querySelector('#shop-dialog-close');
  const cartOpenButton = document.getElementById('shop-cart-open');
  const cartIconButton = document.getElementById('shop-cart-icon-btn');
  const cartDrawer = document.getElementById('shop-cart-drawer');
  const cartContent = document.getElementById('shop-cart-content');
  const cartCloseButton = cartDrawer && cartDrawer.querySelector('.shop-cart-close');
  const cartOverlay = cartDrawer && cartDrawer.querySelector('.shop-cart-overlay');

  if (!shopGrid) return;

  function setShopStatus(message) {
    if (shopStatus) shopStatus.textContent = message;
  }

  const productsQuery = `
    query ShopProducts @inContext(country: PL) {
      products(first: 20) {
        edges {
          node {
            id
            title
            description
            descriptionHtml
            productType
            tags
            images(first: 250) {
              edges {
                node {
                  url
                  altText
                }
              }
            }
            variants(first: 5) {
              edges {
                node {
                  id
                  title
                  image {
                    url
                    altText
                  }
                  selectedOptions {
                    name
                    value
                  }
                  price {
                    amount
                    currencyCode
                  }
                  compareAtPrice {
                    amount
                    currencyCode
                  }
                  availableForSale
                }
              }
            }
          }
        }
      }
    }
  `;

  const cartFields = `
    id
    checkoutUrl
    lines(first: 100) {
      edges {
        node {
          id
          quantity
          cost {
            totalAmount {
              amount
              currencyCode
            }
          }
          merchandise {
            ... on ProductVariant {
              id
              title
              image {
                url
                altText
              }
              price {
                amount
                currencyCode
              }
              product {
                title
              }
            }
          }
        }
      }
    }
    discountCodes {
      code
      applicable
    }
    cost {
      subtotalAmount {
        amount
        currencyCode
      }
      totalAmount {
        amount
        currencyCode
      }
    }
  `;

  let allProducts = [];
  let currentCart = null;
  let previousAccessoriesScrollLeft = 0;
  let accessoriesScrollDirection = 1;

  function updateShopCarouselButtons() {
    if (!accessoriesGrid) return;
    const scrollLeft = accessoriesGrid.scrollLeft;
    if (scrollLeft > previousAccessoriesScrollLeft + 1) {
      accessoriesScrollDirection = 1;
    } else if (scrollLeft < previousAccessoriesScrollLeft - 1) {
      accessoriesScrollDirection = -1;
    }
    previousAccessoriesScrollLeft = scrollLeft;

    const hasHorizontalOverflow = accessoriesGrid.scrollWidth > accessoriesGrid.clientWidth + 2;
    const maxScroll = accessoriesGrid.scrollWidth - accessoriesGrid.clientWidth;
    const atStart = accessoriesGrid.scrollLeft <= 1;
    const atEnd = accessoriesGrid.scrollLeft >= maxScroll - 1;
    const cards = Array.prototype.slice.call(accessoriesGrid.querySelectorAll('.shop-card:not(.shop-skeleton)'));
    const viewportCenter = accessoriesGrid.getBoundingClientRect().left + accessoriesGrid.clientWidth / 2;
    let currentCardIndex = -1;
    let nearestCardDistance = Infinity;
    cards.forEach(function (card, index) {
      const rect = card.getBoundingClientRect();
      const distance = Math.abs(rect.left + rect.width / 2 - viewportCenter);
      if (distance < nearestCardDistance) {
        nearestCardDistance = distance;
        currentCardIndex = index;
      }
    });
    cards.forEach(function (card, index) {
      card.classList.toggle('is-current', index === currentCardIndex);
      card.classList.toggle('is-next', index === currentCardIndex + accessoriesScrollDirection);
    });
    if (accessoriesPreviousButton) {
      accessoriesPreviousButton.hidden = !hasHorizontalOverflow;
      accessoriesPreviousButton.disabled = !hasHorizontalOverflow || atStart;
    }
    if (accessoriesNextButton) {
      accessoriesNextButton.hidden = !hasHorizontalOverflow;
      accessoriesNextButton.disabled = !hasHorizontalOverflow || atEnd;
    }
  }

  function scrollShopCarousel(direction) {
    if (!accessoriesGrid) return;
    const firstCard = accessoriesGrid.querySelector('.shop-card:not(.shop-skeleton)');
    if (!firstCard) return;
    const gap = parseFloat(getComputedStyle(accessoriesGrid).gap) || 0;
    accessoriesGrid.scrollBy({
      left: direction * (firstCard.getBoundingClientRect().width + gap),
      behavior: 'smooth'
    });
  }

  if (accessoriesGrid) {
    accessoriesGrid.addEventListener('scroll', updateShopCarouselButtons, { passive: true });
    accessoriesGrid.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        scrollShopCarousel(event.key === 'ArrowRight' ? 1 : -1);
      }
    });
    accessoriesGrid.addEventListener('load', function (event) {
      if (event.target && event.target.tagName === 'IMG') {
        requestAnimationFrame(updateShopCarouselButtons);
      }
    }, true);
  }
  if (accessoriesPreviousButton) {
    accessoriesPreviousButton.addEventListener('click', function () { scrollShopCarousel(-1); });
  }
  if (accessoriesNextButton) {
    accessoriesNextButton.addEventListener('click', function () { scrollShopCarousel(1); });
  }
  window.addEventListener('resize', updateShopCarouselButtons);

  async function fetchProducts() {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Storefront-Access-Token': STOREFRONT_ACCESS_TOKEN
      },
      body: JSON.stringify({ query: productsQuery })
    });

    if (!response.ok) {
      throw new Error('Shopify API zwróciło HTTP ' + response.status + '.');
    }

    const result = await response.json();
    if (result.errors && result.errors.length) {
      throw new Error(result.errors.map(function (error) { return error.message; }).join(' '));
    }
    if (!result.data || !result.data.products) {
      throw new Error('Odpowiedź Shopify nie zawiera listy produktów.');
    }

    return {
      products: result.data.products.edges.map(function (edge) {
        const product = edge.node;
        const images = product.images.edges.map(function (imageEdge) { return imageEdge.node; });
        return {
          id: product.id,
          title: product.title,
          description: product.description,
          descriptionHtml: product.descriptionHtml,
          productType: product.productType,
          tags: product.tags,
          images: images,
          variants: product.variants.edges.map(function (variantEdge) {
            const variant = variantEdge.node;
            return {
              id: variant.id,
              title: variant.title,
              image: variant.image,
              selectedOptions: variant.selectedOptions,
              price: variant.price,
              compareAtPrice: variant.compareAtPrice,
              availableForSale: variant.availableForSale
            };
          })
        };
      }),
      isMock: false
    };
  }

  function normalizeText(value) {
    return String(value || '').trim().toLowerCase();
  }

  function getProductCategory(product) {
    const categories = [product.productType || ''].concat(product.tags || []).join(' ').toLowerCase();
    if (/akces|accessor/.test(categories)) return 'accessories';
    if (/robot|ball machine|tennis machine/.test(categories)) return 'robots';
    return 'other';
  }

  function isBundleProduct(product) {
    return normalizeText(product.productType) === 'zestaw';
  }

  function splitProducts(products) {
    const mainProduct = products.find(function (product) {
      return getProductCategory(product) === 'robots';
    }) || products.find(function (product) {
      return getProductCategory(product) !== 'accessories';
    }) || null;
    const hasAccessoryCategories = products.some(function (product) {
      return getProductCategory(product) === 'accessories';
    });
    const accessories = products.filter(function (product) {
      if (product === mainProduct) return false;
      return !hasAccessoryCategories || getProductCategory(product) === 'accessories';
    });

    return { mainProduct: mainProduct, accessories: accessories };
  }

  function formatPrice(price) {
    const amount = Number(price.amount);
    if (!Number.isFinite(amount)) return 'Cena niedostępna';
    return new Intl.NumberFormat('pl-PL', {
      style: 'currency',
      currency: price.currencyCode
    }).format(amount);
  }

  function getProductBadge(product) {
    if (!product || !Array.isArray(product.tags)) return '';
    for (const tag of product.tags) {
      const value = String(tag || '').trim();
      if (!/^badge:/i.test(value)) continue;
      const label = value.slice(value.indexOf(':') + 1).trim();
      if (label) return label;
    }
    return '';
  }

  function getDisplayTags(product) {
    if (!product || !Array.isArray(product.tags)) return [];
    return product.tags.filter(function (tag) {
      return !/^badge:/i.test(String(tag || '').trim());
    });
  }

  function getCompareAtPrice(variant) {
    if (!variant || !variant.price || !variant.compareAtPrice) return null;
    const priceAmount = Number(variant.price.amount);
    const compareAmount = Number(variant.compareAtPrice.amount);
    if (!Number.isFinite(priceAmount) || !Number.isFinite(compareAmount) || compareAmount <= priceAmount) return null;
    return variant.compareAtPrice;
  }

  function getSavingsText(variant) {
    const compareAtPrice = getCompareAtPrice(variant);
    if (!compareAtPrice) return '';
    const amount = Math.round(Number(compareAtPrice.amount) - Number(variant.price.amount));
    if (!Number.isFinite(amount) || amount <= 0) return '';
    const currencyFormatter = new Intl.NumberFormat('pl-PL', {
      style: 'currency',
      currency: compareAtPrice.currencyCode,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    });
    const groupedAmount = new Intl.NumberFormat('en-US', {
      maximumFractionDigits: 0,
      useGrouping: true
    }).format(amount).replace(/,/g, '\u00a0');
    let insertedAmount = false;
    return currencyFormatter.formatToParts(-amount).map(function (part) {
      if (part.type === 'integer') {
        if (insertedAmount) return '';
        insertedAmount = true;
        return groupedAmount;
      }
      if (part.type === 'group') return '';
      if (part.type === 'minusSign') return '-';
      return part.value;
    }).join('');
  }

  function extractShowcaseContent(product) {
    const descriptionHtml = String(product.descriptionHtml || '').trim();
    const parsedDescription = descriptionHtml
      ? new DOMParser().parseFromString(descriptionHtml, 'text/html')
      : null;
    const benefits = [];
    const benefitKeys = new Set();
    function addBenefit(value) {
      const benefit = String(value || '').trim();
      const key = benefit.toLowerCase();
      if (!benefit || benefitKeys.has(key)) return;
      benefitKeys.add(key);
      benefits.push(benefit);
    }

    let descriptionText = String(product.description || '');
    if (parsedDescription) {
      const lists = Array.from(parsedDescription.body.querySelectorAll('ul'));
      lists.forEach(function (list) {
        Array.from(list.children).forEach(function (item) {
          if (item.tagName !== 'LI') return;
          const itemContent = item.cloneNode(true);
          itemContent.querySelectorAll('ul').forEach(function (nestedList) { nestedList.remove(); });
          addBenefit(itemContent.textContent);
        });
        list.remove();
      });

      const textMarkup = parsedDescription.body.innerHTML
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(?:p|div|h[1-6])\s*>/gi, '\n');
      descriptionText = new DOMParser().parseFromString(textMarkup, 'text/html').body.textContent || '';
      if (!descriptionText.trim() && !lists.length) descriptionText = String(product.description || '');
    }

    const descriptionLines = [];
    descriptionText.split(/\r?\n/).forEach(function (line) {
      const bullet = /^\s*(?:✓|[-•])\s*(.+?)\s*$/.exec(line);
      if (bullet) addBenefit(bullet[1]);
      else if (line.trim()) descriptionLines.push(line.trim());
    });

    return {
      description: descriptionLines.join(' '),
      benefits: benefits
    };
  }

  function createElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function safeImageUrl(value) {
    try {
      const url = new URL(value, window.location.href);
      if (url.protocol === 'https:' || url.origin === window.location.origin) return url.href;
    } catch (error) {
      console.warn('Pominięto nieprawidłowy adres zdjęcia produktu.', error);
    }
    return '';
  }

  function appendDialogMetaRow(list, label, value) {
    if (!value) return;
    const row = createElement('div');
    row.appendChild(createElement('dt', '', label));
    row.appendChild(createElement('dd', '', value));
    list.appendChild(row);
  }

  function openProductDialog(product) {
    if (!productDialog || !dialogContent || !dialogHeader || typeof productDialog.showModal !== 'function') return;

    dialogContent.replaceChildren(dialogHeader);
    const images = (Array.isArray(product.images) ? product.images : [])
      .map(function (image) {
        return { url: safeImageUrl(image.url), altText: image.altText || product.title };
      })
      .filter(function (image) { return Boolean(image.url); });

    const gallery = createElement('div', 'shop-dialog-gallery' + (images.length <= 1 ? ' is-single-image' : ''));
    const imageWrap = createElement('div', 'shop-dialog-image-wrap');
    const mainImage = createElement('img', 'shop-dialog-image');
    mainImage.loading = 'lazy';
    gallery.appendChild(imageWrap);

    let activeImageIndex = 0;
    function showDialogImage(index, revealActiveThumbnail) {
      if (!images.length) return;
      activeImageIndex = (index + images.length) % images.length;
      mainImage.src = images[activeImageIndex].url;
      mainImage.alt = images[activeImageIndex].altText;
      if (!imageWrap.contains(mainImage)) imageWrap.appendChild(mainImage);
      let activeThumbnail = null;
      gallery.querySelectorAll('.shop-dialog-thumbnail').forEach(function (thumbnail, thumbnailIndex) {
        const isActive = thumbnailIndex === activeImageIndex;
        thumbnail.classList.toggle('is-active', isActive);
        thumbnail.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        if (isActive) activeThumbnail = thumbnail;
      });
      if (revealActiveThumbnail && activeThumbnail) {
        const thumbnails = activeThumbnail.parentElement;
        const stripRect = thumbnails.getBoundingClientRect();
        const thumbnailRect = activeThumbnail.getBoundingClientRect();
        const stripStyle = getComputedStyle(thumbnails);
        if (window.matchMedia('(min-width: 571px) and (max-width: 820px)').matches) {
          const topEdge = stripRect.top + (parseFloat(stripStyle.paddingTop) || 0);
          const bottomEdge = stripRect.top + thumbnails.clientHeight - (parseFloat(stripStyle.paddingBottom) || 0);
          if (thumbnailRect.top < topEdge) {
            thumbnails.scrollBy({ top: thumbnailRect.top - topEdge, behavior: 'smooth' });
          } else if (thumbnailRect.bottom > bottomEdge) {
            thumbnails.scrollBy({ top: thumbnailRect.bottom - bottomEdge, behavior: 'smooth' });
          }
        } else {
          const leftEdge = stripRect.left + (parseFloat(stripStyle.paddingLeft) || 0);
          const rightEdge = stripRect.left + thumbnails.clientWidth - (parseFloat(stripStyle.paddingRight) || 0);
          if (thumbnailRect.left < leftEdge) {
            thumbnails.scrollBy({ left: thumbnailRect.left - leftEdge, behavior: 'smooth' });
          } else if (thumbnailRect.right > rightEdge) {
            thumbnails.scrollBy({ left: thumbnailRect.right - rightEdge, behavior: 'smooth' });
          }
        }
      }
    }

    if (images.length) {
      showDialogImage(0);
      if (images.length > 1) {
        const previousButton = createElement('button', 'shop-dialog-carousel-button shop-dialog-carousel-prev', '‹');
        previousButton.type = 'button';
        previousButton.setAttribute('aria-label', 'Poprzednie zdjęcie');
        previousButton.addEventListener('click', function () { showDialogImage(activeImageIndex - 1, true); });
        const nextButton = createElement('button', 'shop-dialog-carousel-button shop-dialog-carousel-next', '›');
        nextButton.type = 'button';
        nextButton.setAttribute('aria-label', 'Następne zdjęcie');
        nextButton.addEventListener('click', function () { showDialogImage(activeImageIndex + 1, true); });
        imageWrap.appendChild(previousButton);
        imageWrap.appendChild(nextButton);

        mainImage.draggable = false;
        let pointerStartX = null;
        let pointerStartY = null;
        imageWrap.addEventListener('pointerdown', function (event) {
          if (event.pointerType !== 'touch' || !event.isPrimary) {
            pointerStartX = null;
            pointerStartY = null;
            return;
          }
          pointerStartX = event.clientX;
          pointerStartY = event.clientY;
        });
        imageWrap.addEventListener('pointerup', function (event) {
          if (pointerStartX === null || pointerStartY === null) return;
          const deltaX = event.clientX - pointerStartX;
          const deltaY = event.clientY - pointerStartY;
          pointerStartX = null;
          pointerStartY = null;
          if (Math.abs(deltaX) < 40 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
          showDialogImage(activeImageIndex + (deltaX < 0 ? 1 : -1), true);
        });
        imageWrap.addEventListener('pointercancel', function () {
          pointerStartX = null;
          pointerStartY = null;
        });

        const thumbnails = createElement('div', 'shop-dialog-thumbnails');
        function scrollThumbnailsFromEdge(thumbnail) {
          const stripRect = thumbnails.getBoundingClientRect();
          const thumbnailRect = thumbnail.getBoundingClientRect();
          const stripStyle = getComputedStyle(thumbnails);
          const isVertical = window.matchMedia('(min-width: 571px) and (max-width: 820px)').matches;
          const startEdge = isVertical
            ? stripRect.top + (parseFloat(stripStyle.paddingTop) || 0)
            : stripRect.left + (parseFloat(stripStyle.paddingLeft) || 0);
          const endEdge = isVertical
            ? stripRect.top + thumbnails.clientHeight - (parseFloat(stripStyle.paddingBottom) || 0)
            : stripRect.left + thumbnails.clientWidth - (parseFloat(stripStyle.paddingRight) || 0);
          const itemStart = isVertical ? thumbnailRect.top : thumbnailRect.left;
          const itemEnd = isVertical ? thumbnailRect.bottom : thumbnailRect.right;
          const itemSize = isVertical ? thumbnailRect.height : thumbnailRect.width;
          const gap = parseFloat(isVertical ? stripStyle.rowGap : stripStyle.columnGap) || 0;
          const scrollStep = (itemSize + gap) * 3;
          const scrollPosition = isVertical ? thumbnails.scrollTop : thumbnails.scrollLeft;
          const maxScroll = isVertical
            ? thumbnails.scrollHeight - thumbnails.clientHeight
            : thumbnails.scrollWidth - thumbnails.clientWidth;
          const scrollBy = isVertical ? { top: 0 } : { left: 0 };

          if (itemEnd >= endEdge - 1 && scrollPosition < maxScroll - 1) {
            if (isVertical) scrollBy.top = Math.min(scrollStep, maxScroll - scrollPosition);
            else scrollBy.left = Math.min(scrollStep, maxScroll - scrollPosition);
            thumbnails.scrollBy(Object.assign(scrollBy, { behavior: 'smooth' }));
          } else if (itemStart <= startEdge + 1 && scrollPosition > 1) {
            if (isVertical) scrollBy.top = -Math.min(scrollStep, scrollPosition);
            else scrollBy.left = -Math.min(scrollStep, scrollPosition);
            thumbnails.scrollBy(Object.assign(scrollBy, { behavior: 'smooth' }));
          }
        }

        images.forEach(function (image, index) {
          const thumbnail = createElement('button', 'shop-dialog-thumbnail' + (index === 0 ? ' is-active' : ''));
          thumbnail.type = 'button';
          thumbnail.setAttribute('aria-label', 'Pokaż zdjęcie ' + (index + 1) + ': ' + image.altText);
          thumbnail.setAttribute('aria-pressed', index === 0 ? 'true' : 'false');
          const thumbnailImage = createElement('img', '');
          thumbnailImage.src = image.url;
          thumbnailImage.alt = '';
          thumbnailImage.loading = 'lazy';
          thumbnail.appendChild(thumbnailImage);
          thumbnail.addEventListener('click', function () {
            showDialogImage(index);
            scrollThumbnailsFromEdge(thumbnail);
          });
          thumbnails.appendChild(thumbnail);
        });
        gallery.appendChild(thumbnails);
      }
    } else {
      imageWrap.appendChild(createElement('span', 'shop-card-image-placeholder', 'Zdjęcie produktu wkrótce'));
    }

    const details = createElement('div', 'shop-dialog-details');
    if (product.productType) details.appendChild(createElement('span', 'shop-card-type', product.productType));
    const badgeLabel = getProductBadge(product);
    if (badgeLabel) details.appendChild(createElement('span', 'shop-deal-badge', badgeLabel));
    details.appendChild(createElement('h2', 'shop-dialog-title', product.title));
    details.lastChild.id = 'shop-dialog-title';
    details.appendChild(createElement('p', 'shop-dialog-description', product.description || 'Brak dodatkowego opisu produktu.'));

    const displayTags = getDisplayTags(product);
    if (displayTags.length) {
      const tagList = createElement('div', 'shop-showcase-tags');
      displayTags.forEach(function (tag) {
        tagList.appendChild(createElement('span', 'shop-showcase-tag', tag));
      });
      details.appendChild(tagList);
    }

    const featureGrid = createElement('div', 'shop-dialog-feature-grid');
    const featureItems = [];
    if (product.productType) featureItems.push({ label: 'Typ produktu', value: product.productType });
    (product.variants || []).forEach(function (variant) {
      (variant.selectedOptions || []).forEach(function (option) {
        if (featureItems.length < 4 && !featureItems.some(function (item) { return item.value === option.value; })) {
          featureItems.push({ label: option.name, value: option.value });
        }
      });
    });
    if (!featureItems.some(function (item) { return item.label === 'Dostępność'; })) {
      featureItems.push({
        label: 'Dostępność',
        value: (product.variants || []).some(function (variant) { return variant.availableForSale; }) ? 'Dostępny' : 'Niedostępny'
      });
    }
    featureItems.slice(0, 4).forEach(function (feature) {
      const tile = createElement('div', 'shop-dialog-feature');
      tile.appendChild(createElement('span', 'shop-dialog-feature-label', feature.label));
      tile.appendChild(createElement('strong', 'shop-dialog-feature-value', feature.value));
      featureGrid.appendChild(tile);
    });
    details.appendChild(featureGrid);

    const variants = product.variants || [];
    const firstAvailableVariantIndex = variants.findIndex(function (variant) { return variant.availableForSale; });
    const initialVariantIndex = firstAvailableVariantIndex === -1 ? 0 : firstAvailableVariantIndex;
    let selectedVariant = variants[initialVariantIndex] || null;
    const footer = createElement('div', 'shop-card-footer');
    const priceBlock = createElement('div', 'shop-dialog-price-block');
    const priceLabel = createElement('span', 'shop-dialog-price-label', 'Cena promocyjna');
    const priceRow = createElement('div', 'shop-dialog-price-row');
    const price = createElement('span', 'shop-price', selectedVariant ? formatPrice(selectedVariant.price) : 'Cena niedostępna');
    const comparePrice = createElement('del', 'shop-compare-price');
    function updateDialogPrice(variant) {
      const compareAtPrice = getCompareAtPrice(variant);
      price.textContent = variant ? formatPrice(variant.price) : 'Cena niedostępna';
      comparePrice.textContent = compareAtPrice ? formatPrice(compareAtPrice) : '';
      comparePrice.hidden = !compareAtPrice;
      priceLabel.hidden = !compareAtPrice;
    }
    priceRow.appendChild(price);
    priceRow.appendChild(comparePrice);
    priceBlock.appendChild(priceLabel);
    priceBlock.appendChild(priceRow);
    footer.appendChild(priceBlock);
    updateDialogPrice(selectedVariant);

    if (variants.length > 1) {
      const field = createElement('div', 'shop-variant-field');
      const select = createElement('select', 'shop-variant-select');
      const label = createElement('label', '', 'Wariant');
      select.id = 'shop-dialog-variant';
      select.setAttribute('aria-label', 'Wybierz wariant produktu ' + product.title);
      label.htmlFor = select.id;
      variants.forEach(function (variant, index) {
        const option = createElement('option', '', variant.title);
        option.value = String(index);
        option.disabled = !variant.availableForSale;
        if (index === initialVariantIndex) option.selected = true;
        select.appendChild(option);
      });
      select.addEventListener('change', function () {
        selectedVariant = variants[Number(select.value)] || null;
        updateDialogPrice(selectedVariant);
        addButton.disabled = !selectedVariant || !selectedVariant.availableForSale;
        addButton.textContent = addButton.disabled ? 'Niedostępny' : 'Dodaj do koszyka';
      });
      field.appendChild(label);
      field.appendChild(select);
      details.appendChild(field);
    }

    const addButton = createElement('button', 'btn shop-add-button', 'Dodaj do koszyka');
    addButton.type = 'button';
    addButton.disabled = !selectedVariant || !selectedVariant.availableForSale;
    if (addButton.disabled) addButton.textContent = 'Niedostępny';
    addButton.addEventListener('click', async function () {
      if (!selectedVariant || !selectedVariant.availableForSale) return;
      try {
        await window.addToCart(selectedVariant.id, 1);
        setShopStatus('Dodano „' + product.title + '” do koszyka.');
        productDialog.close();
      } catch (error) {
        console.error('Nie udało się dodać produktu do koszyka.', error);
        setShopStatus('Nie udało się zapisać koszyka. Sprawdź ustawienia przeglądarki i spróbuj ponownie.');
      }
    });
    footer.appendChild(addButton);
    details.appendChild(footer);
    dialogContent.appendChild(gallery);
    dialogContent.appendChild(details);

    productDialog.showModal();
  }

  if (dialogCloseButton) {
    dialogCloseButton.addEventListener('click', function () { productDialog.close(); });
  }
  if (productDialog) {
    productDialog.addEventListener('click', function (event) {
      if (event.target === productDialog) productDialog.close();
    });
  }

  function createProductCard(product) {
    const card = createElement('article', 'shop-card');
    card.tabIndex = 0;
    card.setAttribute('role', 'group');
    card.setAttribute('aria-label', 'Zobacz szczegóły produktu ' + product.title);
    card.addEventListener('click', function (event) {
      if (event.target.closest('button')) return;
      openProductDialog(product);
    });
    card.addEventListener('keydown', function (event) {
      if (event.target !== card || (event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault();
      openProductDialog(product);
    });
    const imageWrap = createElement('div', 'shop-card-image-wrap');
    const images = Array.isArray(product.images) ? product.images : [];

    if (images.length && safeImageUrl(images[0].url)) {
      const image = createElement('img', 'shop-card-image');
      image.src = safeImageUrl(images[0].url);
      image.alt = images[0].altText || product.title;
      image.loading = 'lazy';
      image.decoding = 'async';
      imageWrap.appendChild(image);
    } else {
      imageWrap.appendChild(createElement('span', 'shop-card-image-placeholder', 'Zdjęcie produktu wkrótce'));
    }

    const content = createElement('div', 'shop-card-content');
    content.appendChild(createElement('h3', 'shop-card-title', product.title));

    const variants = product.variants || [];
    const selectedVariant = variants.find(function (variant) { return variant.availableForSale; }) || null;
    const footer = createElement('div', 'shop-accessory-card-footer');
    const price = createElement('span', 'shop-price', selectedVariant ? formatPrice(selectedVariant.price) : 'Cena niedostępna');
    footer.appendChild(price);
    const addButton = createElement('button', 'btn shop-accessory-add-button', 'Dodaj do koszyka');
    addButton.type = 'button';
    addButton.disabled = !selectedVariant;
    addButton.setAttribute('aria-label', 'Dodaj ' + product.title + ' do koszyka');
    addButton.addEventListener('click', async function () {
      if (!selectedVariant) return;
      try {
        await window.addToCart(selectedVariant.id, 1);
        setShopStatus('Dodano „' + product.title + '” do koszyka.');
      } catch (error) {
        console.error('Nie udało się dodać produktu do koszyka.', error);
        setShopStatus('Nie udało się zapisać koszyka. Sprawdź ustawienia przeglądarki i spróbuj ponownie.');
      }
    });
    footer.appendChild(addButton);
    content.appendChild(footer);
    card.appendChild(imageWrap);
    card.appendChild(content);

    return card;
  }

  function createShowcaseSpeakerIcon(isMuted) {
    const svgNamespace = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(svgNamespace, 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute('fill', 'none');
    icon.setAttribute('stroke', 'currentColor');
    icon.setAttribute('stroke-width', '1.8');
    icon.setAttribute('stroke-linecap', 'round');
    icon.setAttribute('stroke-linejoin', 'round');

    const speaker = document.createElementNS(svgNamespace, 'path');
    speaker.setAttribute('d', 'M11 5 6 9H2v6h4l5 4V5z');
    icon.appendChild(speaker);

    const sound = document.createElementNS(svgNamespace, 'path');
    sound.setAttribute('d', isMuted ? 'm16 9 5 6m0-6-5 6' : 'M15.5 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13');
    icon.appendChild(sound);
    return icon;
  }

  function renderSingleProductShowcase(product) {
    shopGrid.classList.add('is-single-showcase');
    shopGrid.classList.remove('is-single', 'is-pair');
    shopGrid.replaceChildren();
    shopGrid.setAttribute('aria-busy', 'false');

    const showcase = createElement('div', 'shop-showcase');
    const videoColumn = createElement('div', 'shop-showcase-video-col');
    const video = createElement('video', 'shop-showcase-video');
    video.src = SHOWCASE_VIDEO_URL;
    video.autoplay = true;
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('aria-label', 'Film prezentujący produkt ' + product.title);

    const muteButton = createElement('button', 'shop-showcase-mute');
    muteButton.type = 'button';
    muteButton.setAttribute('aria-label', 'Włącz dźwięk');
    muteButton.setAttribute('aria-pressed', 'false');
    muteButton.appendChild(createShowcaseSpeakerIcon(true));
    muteButton.addEventListener('click', function () {
      video.muted = !video.muted;
      muteButton.setAttribute('aria-label', video.muted ? 'Włącz dźwięk' : 'Wycisz dźwięk');
      muteButton.setAttribute('aria-pressed', video.muted ? 'false' : 'true');
      muteButton.replaceChildren(createShowcaseSpeakerIcon(video.muted));
    });
    videoColumn.appendChild(video);
    videoColumn.appendChild(muteButton);

    const infoColumn = createElement('div', 'shop-showcase-info-col');
    const badgeLabel = getProductBadge(product);
    if (badgeLabel) {
      const badge = createElement('span', 'shop-deal-badge shop-showcase-deal-badge');
      badge.appendChild(createElement('span', 'shop-deal-indicator'));
      badge.appendChild(createElement('span', 'shop-deal-label', badgeLabel));
      infoColumn.appendChild(badge);
    }
    infoColumn.appendChild(createElement('h3', 'shop-showcase-title', product.title));

    const tags = getDisplayTags(product);
    if (tags.length) {
      const tagList = createElement('div', 'shop-showcase-tags');
      tags.forEach(function (tag) {
        tagList.appendChild(createElement('span', 'shop-showcase-tag', tag));
      });
      infoColumn.appendChild(tagList);
    }

    const showcaseContent = extractShowcaseContent(product);
    infoColumn.appendChild(createElement('p', 'shop-showcase-description', showcaseContent.description || 'Poznaj szczegóły produktu i wybierz wariant dopasowany do swojego treningu.'));

    const variants = product.variants || [];
    const firstAvailableVariantIndex = variants.findIndex(function (variant) { return variant.availableForSale; });
    const initialVariantIndex = firstAvailableVariantIndex === -1 ? 0 : firstAvailableVariantIndex;
    let selectedVariant = variants[initialVariantIndex] || null;

    const priceBlock = createElement('div', 'shop-showcase-price-block');
    const priceLabel = createElement('span', 'shop-showcase-price-label', 'Cena');
    priceBlock.appendChild(priceLabel);
    const priceRow = createElement('div', 'shop-showcase-price-row');
    const price = createElement('span', 'shop-showcase-price', selectedVariant ? formatPrice(selectedVariant.price) : 'Cena niedostępna');
    const comparePrice = createElement('del', 'shop-showcase-compare-price');
    const savings = createElement('span', 'shop-showcase-savings');
    savings.hidden = true;
    function updateShowcasePrice(variant) {
      const compareAtPrice = getCompareAtPrice(variant);
      price.textContent = variant ? formatPrice(variant.price) : 'Cena niedostępna';
      comparePrice.textContent = compareAtPrice ? formatPrice(compareAtPrice) : '';
      comparePrice.hidden = !compareAtPrice;
      priceRow.classList.toggle('is-discounted', Boolean(compareAtPrice));
      priceLabel.textContent = compareAtPrice ? 'Cena promocyjna' : 'Cena';
      savings.textContent = getSavingsText(variant);
      savings.hidden = !savings.textContent;
    }
    priceRow.appendChild(price);
    priceRow.appendChild(comparePrice);
    priceRow.appendChild(savings);
    priceBlock.appendChild(priceRow);
    updateShowcasePrice(selectedVariant);
    infoColumn.appendChild(priceBlock);

    if (showcaseContent.benefits.length) {
      const benefits = createElement('ul', 'shop-showcase-benefits');
      showcaseContent.benefits.forEach(function (benefit) {
        const item = createElement('li', '');
        const check = createElement('span', 'shop-showcase-benefit-check', '✓');
        check.setAttribute('aria-hidden', 'true');
        item.appendChild(check);
        item.appendChild(createElement('span', '', benefit));
        benefits.appendChild(item);
      });
      infoColumn.appendChild(benefits);
    }

    if (variants.length > 1) {
      const field = createElement('div', 'shop-variant-field shop-showcase-variant-field');
      const select = createElement('select', 'shop-variant-select');
      const label = createElement('label', '', 'Wariant');
      select.id = 'shop-showcase-variant';
      select.setAttribute('aria-label', 'Wybierz wariant produktu ' + product.title);
      label.htmlFor = select.id;
      variants.forEach(function (variant, index) {
        const option = createElement('option', '', variant.title);
        option.value = String(index);
        option.disabled = !variant.availableForSale;
        if (index === initialVariantIndex) option.selected = true;
        select.appendChild(option);
      });
      field.appendChild(label);
      field.appendChild(select);
      infoColumn.appendChild(field);
      select.addEventListener('change', function () {
        selectedVariant = variants[Number(select.value)] || null;
        updateShowcasePrice(selectedVariant);
        addButton.disabled = !selectedVariant || !selectedVariant.availableForSale;
        addButton.textContent = addButton.disabled ? 'Niedostępny' : 'Dodaj do koszyka';
      });
    }

    const actions = createElement('div', 'shop-showcase-actions');
    const addButton = createElement('button', 'btn shop-showcase-add', 'Dodaj do koszyka');
    addButton.type = 'button';
    addButton.disabled = !selectedVariant || !selectedVariant.availableForSale;
    if (addButton.disabled) addButton.textContent = 'Niedostępny';
    addButton.addEventListener('click', async function () {
      if (!selectedVariant || !selectedVariant.availableForSale) return;
      try {
        await window.addToCart(selectedVariant.id, 1);
        setShopStatus('Dodano „' + product.title + '” do koszyka.');
      } catch (error) {
        console.error('Nie udało się dodać produktu do koszyka.', error);
        setShopStatus('Nie udało się zapisać koszyka. Sprawdź ustawienia przeglądarki i spróbuj ponownie.');
      }
    });
    const detailsButton = createElement('button', 'shop-showcase-details-button', 'Szczegóły produktu');
    detailsButton.type = 'button';
    detailsButton.addEventListener('click', function () { openProductDialog(product); });
    actions.appendChild(addButton);
    actions.appendChild(detailsButton);
    infoColumn.appendChild(actions);

    const galleryColumn = createElement('div', 'shop-showcase-gallery-col');
    const images = (product.images || []).map(function (image) {
      return { url: safeImageUrl(image.url), altText: image.altText || product.title };
    }).filter(function (image) { return Boolean(image.url); });
    const mainImageWrap = createElement('div', 'shop-showcase-main-image-wrap');
    if (images.length) {
      const mainImage = createElement('img', 'shop-showcase-main-image');
      mainImage.src = images[0].url;
      mainImage.alt = images[0].altText;
      mainImageWrap.appendChild(mainImage);

      if (images.length > 1) {
        const thumbnails = createElement('div', 'shop-showcase-thumbnails');
        images.slice(0, 4).forEach(function (image, index) {
          const thumbnail = createElement('button', 'shop-showcase-thumbnail' + (index === 0 ? ' is-active' : ''));
          thumbnail.type = 'button';
          thumbnail.setAttribute('aria-label', 'Pokaż zdjęcie ' + (index + 1) + ': ' + image.altText);
          thumbnail.setAttribute('aria-pressed', index === 0 ? 'true' : 'false');
          const thumbnailImage = createElement('img', '');
          thumbnailImage.src = image.url;
          thumbnailImage.alt = '';
          thumbnailImage.loading = 'lazy';
          thumbnail.appendChild(thumbnailImage);
          thumbnail.addEventListener('click', function () {
            mainImage.src = image.url;
            mainImage.alt = image.altText;
            thumbnails.querySelectorAll('.shop-showcase-thumbnail').forEach(function (button) {
              const isActive = button === thumbnail;
              button.classList.toggle('is-active', isActive);
              button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
            });
          });
          thumbnails.appendChild(thumbnail);
        });
        galleryColumn.appendChild(mainImageWrap);
        galleryColumn.appendChild(thumbnails);
      } else {
        galleryColumn.appendChild(mainImageWrap);
      }
    } else {
      mainImageWrap.appendChild(createElement('span', 'shop-card-image-placeholder', 'Zdjęcie produktu wkrótce'));
      galleryColumn.appendChild(mainImageWrap);
    }

    showcase.appendChild(videoColumn);
    showcase.appendChild(infoColumn);
    showcase.appendChild(galleryColumn);
    shopGrid.appendChild(showcase);
  }

  function renderAccessories(accessories) {
    if (!accessoriesGrid) return;
    const availableAccessories = accessories.filter(function (product) {
      return (product.variants || []).some(function (variant) { return variant.availableForSale; });
    });

    accessoriesGrid.replaceChildren();
    accessoriesGrid.setAttribute('aria-busy', 'false');
    if (accessoriesSection) accessoriesSection.hidden = !availableAccessories.length;
    if (!availableAccessories.length) {
      return;
    }

    availableAccessories.forEach(function (product) {
      accessoriesGrid.appendChild(createProductCard(product));
    });
    requestAnimationFrame(updateShopCarouselButtons);
  }

  function createBundleImagePlaceholder() {
  const placeholder = createElement('div', 'shop-bundle-image-placeholder');
  placeholder.innerHTML = `
    <svg viewBox="0 0 140 160" width="120" height="136" aria-hidden="true" fill="none">
      <rect x="40" y="14" width="60" height="66" rx="16" fill="#e4e4e7" stroke="#52525b" stroke-width="2.5"/>
      <!-- Główny fiolet ze strony (wizjer) -->
      <rect x="52" y="28" width="12" height="34" rx="6" fill="var(--accent, #7c3aed)"/>
      <circle cx="84" cy="44" r="7" fill="#27272a"/>
      <rect x="46" y="80" width="48" height="42" rx="10" fill="#d4d4d8" stroke="#52525b" stroke-width="2.5"/>
      <!-- Drugi odcień fioletu ze strony (sensory) -->
      <circle cx="52" cy="102" r="5" fill="var(--accent-light, var(--accent, #a855f7))"/>
      <circle cx="88" cy="102" r="5" fill="var(--accent-light, var(--accent, #a855f7))"/>
      <line x1="46" y1="112" x2="22" y2="144" stroke="#3f3f46" stroke-width="5" stroke-linecap="round"/>
      <line x1="94" y1="112" x2="118" y2="144" stroke="#3f3f46" stroke-width="5" stroke-linecap="round"/>
      <circle cx="22" cy="146" r="6" fill="#18181b"/>
      <circle cx="118" cy="146" r="6" fill="#18181b"/>
    </svg>
    <span>Robot AceiiLab A1</span>
  `;
  return placeholder;
}

  const BUNDLE_SECTION_TITLE = 'AceiiLab A1 — Gotowe zestawy treningowe';

  function parseBundleProduct(product) {
    const fullTitle = String(product.title || '');
    const titleParts = fullTitle.split(/\s*[–—-]\s+/);
    const tileTitle = (titleParts.length > 1 ? titleParts.slice(1).join(' - ') : fullTitle)
      .replace(/^[–—-]\s*/, '')
      .trim();
    const variant = (product.variants || [])[0] || null;
    const priceAmount = variant && variant.price ? Number(variant.price.amount) : NaN;
    const compareAmount = variant && variant.compareAtPrice ? Number(variant.compareAtPrice.amount) : NaN;
    const savedAmount = Number.isFinite(priceAmount) && Number.isFinite(compareAmount) && compareAmount > priceAmount
      ? compareAmount - priceAmount
      : 0;
    const savingsText = savedAmount > 0
      ? 'Oszczędzasz ' + formatPrice({
        amount: savedAmount.toFixed(2),
        currencyCode: variant.compareAtPrice.currencyCode
      })
      : '';

    return {
      product: product,
      tileTitle: tileTitle || fullTitle,
      variant: variant,
      savedAmount: savedAmount,
      savingsText: savingsText
    };
  }

  function appendSafeBundleDescription(container, descriptionHtml, description) {
    const content = String(descriptionHtml || '').trim();
    if (!content) {
      container.textContent = description || 'Szczegóły zestawu nie są obecnie dostępne.';
      return;
    }

    const allowedTags = ['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'UL', 'OL', 'LI', 'A'];
    const parsed = new DOMParser().parseFromString(content, 'text/html');
    function copyNode(parent, node) {
      if (node.nodeType === Node.TEXT_NODE) {
        parent.appendChild(document.createTextNode(node.nodeValue));
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;

      const tagName = node.tagName.toUpperCase();
      if (allowedTags.indexOf(tagName) === -1) {
        Array.prototype.forEach.call(node.childNodes, function (child) { copyNode(parent, child); });
        return;
      }

      const element = document.createElement(tagName.toLowerCase());
      if (tagName === 'A') {
        const href = node.getAttribute('href');
        if (href) {
          try {
            const url = new URL(href, window.location.href);
            if (url.protocol === 'https:' || url.origin === window.location.origin) {
              element.href = url.href;
            }
          } catch (error) {
            console.warn('Pominięto nieprawidłowy odnośnik w opisie zestawu.', error);
          }
        }
      }
      Array.prototype.forEach.call(node.childNodes, function (child) { copyNode(element, child); });
      parent.appendChild(element);
    }

    Array.prototype.forEach.call(parsed.body.childNodes, function (node) { copyNode(container, node); });
  }

  function renderBundles(bundleProducts) {
    if (!shopBundlesSection) return;
    const products = (Array.isArray(bundleProducts) ? bundleProducts : []).slice(0, 6);
    shopBundlesSection.hidden = !products.length;
    if (!shopBundlesContent) return;

    shopBundlesContent.replaceChildren();
    if (!products.length) return;

    const bundles = products.map(parseBundleProduct);
    const sectionHeading = createElement('h2', 'shop-bundles-title', BUNDLE_SECTION_TITLE);
    sectionHeading.id = 'shop-bundles-title';
    shopBundlesContent.appendChild(sectionHeading);
    const tabs = createElement('div', 'shop-bundle-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Wybierz zestaw treningowy');
    const card = createElement('div', 'shop-bundles-card');
    card.id = 'shop-bundles-panel';
    card.setAttribute('role', 'tabpanel');
    const gallery = createElement('div', 'shop-bundles-gallery-col');
    const bundleTags = createElement('div', 'shop-bundles-tags');
    const mainImageWrap = createElement('div', 'shop-bundles-main-image-wrap');
    const info = createElement('div', 'shop-bundles-info-col');
    const selectedTitle = createElement('h3', 'shop-bundles-product-title');
    info.appendChild(selectedTitle);
    const mobileOptions = createElement('div', 'shop-bundle-mobile-options');
    mobileOptions.setAttribute('role', 'group');
    mobileOptions.setAttribute('aria-label', 'Wybierz zestaw treningowy');
    info.appendChild(mobileOptions);
    const contents = createElement('div', 'shop-bundles-contents');
    const description = createElement('div', 'shop-bundles-description');
    contents.appendChild(description);
    const priceBlock = createElement('div', 'shop-bundles-price-block');
    priceBlock.appendChild(createElement('span', 'shop-bundles-price-label', 'Cena zestawu'));
    const priceRow = createElement('div', 'shop-bundles-price-row');
    const price = createElement('span', 'shop-bundles-price');
    const comparePrice = createElement('del', 'shop-bundles-compare-price');
    const savingsPill = createElement('span', 'shop-bundles-savings');
    priceRow.appendChild(price);
    priceRow.appendChild(comparePrice);
    priceRow.appendChild(savingsPill);
    priceBlock.appendChild(priceRow);
    const purchaseBar = createElement('div', 'shop-bundles-purchase-bar');
    const addButton = createElement('button', 'btn shop-bundles-add', 'Dodaj zestaw do koszyka');
    addButton.type = 'button';
    purchaseBar.appendChild(priceBlock);
    purchaseBar.appendChild(addButton);

    let selectedBundle = null;
    function selectBundle(bundle, selectedControl) {
      selectedBundle = bundle;
      const selectedIndex = Number(selectedControl.dataset.bundleIndex);
      tabs.querySelectorAll('.shop-bundle-tab').forEach(function (tab) {
        const isSelected = Number(tab.dataset.bundleIndex) === selectedIndex;
        tab.classList.toggle('is-selected', isSelected);
        tab.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        tab.tabIndex = isSelected ? 0 : -1;
      });
      mobileOptions.querySelectorAll('.shop-bundle-mobile-option').forEach(function (option) {
        const isSelected = Number(option.dataset.bundleIndex) === selectedIndex;
        option.classList.toggle('is-selected', isSelected);
        option.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      });
      card.setAttribute('aria-labelledby', selectedControl.id);

      selectedTitle.textContent = bundle.product.title;
      setGalleryImage(bundle);
      description.replaceChildren();
      appendSafeBundleDescription(description, bundle.product.descriptionHtml, bundle.product.description);
      price.textContent = bundle.variant && bundle.variant.price ? formatPrice(bundle.variant.price) : 'Cena niedostępna';
      comparePrice.textContent = bundle.variant && bundle.variant.compareAtPrice && bundle.savedAmount > 0
        ? formatPrice(bundle.variant.compareAtPrice)
        : '';
      comparePrice.hidden = !comparePrice.textContent;
      savingsPill.textContent = bundle.savingsText;
      savingsPill.hidden = !bundle.savingsText;
      addButton.disabled = !bundle.variant || !bundle.variant.availableForSale;
      addButton.textContent = addButton.disabled ? 'Niedostępny' : 'Dodaj zestaw do koszyka';
    }

    function setGalleryImage(bundle) {
      bundleTags.replaceChildren();
      const displayTags = getDisplayTags(bundle.product);
      const baseTags = displayTags.filter(function (tag) { return !String(tag).trim().startsWith('+'); });
      const addonTags = displayTags.filter(function (tag) { return String(tag).trim().startsWith('+'); });
      baseTags.concat(addonTags).forEach(function (tag) {
        const isAddon = String(tag).trim().startsWith('+');
        const tagClass = isAddon ? 'shop-bundle-tag is-addon' : 'shop-bundle-tag is-base';
        bundleTags.appendChild(createElement('span', tagClass, String(tag)));
      });
      const variantImage = bundle.variant && bundle.variant.image;
      const productImage = (bundle.product.images || [])[0];
      const image = variantImage && safeImageUrl(variantImage.url) ? variantImage : productImage;
      const imageUrl = image ? safeImageUrl(image.url) : '';
      mainImageWrap.replaceChildren();
      if (!imageUrl) {
        mainImageWrap.appendChild(createBundleImagePlaceholder());
      } else {
        const mainImage = createElement('img', 'shop-bundles-main-image');
        mainImage.src = imageUrl;
        mainImage.alt = image.altText || bundle.product.title;
        mainImage.addEventListener('error', function () {
          if (mainImageWrap.contains(mainImage)) {
            mainImageWrap.replaceChildren(createBundleImagePlaceholder());
          }
        });
        mainImageWrap.appendChild(mainImage);
      }
    }

    bundles.forEach(function (bundle, index) {
      const variant = bundle.variant;
      const tab = createElement('button', 'shop-bundle-tab');
      tab.type = 'button';
      tab.id = 'shop-bundle-tab-' + index;
      tab.dataset.bundleIndex = String(index);
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', card.id);
      tab.setAttribute('aria-selected', 'false');
      tab.tabIndex = -1;
      tab.appendChild(createElement('span', 'shop-bundle-tab-title', bundle.tileTitle));
      tab.appendChild(createElement('span', 'shop-bundle-tab-price', variant && variant.price ? formatPrice(variant.price) : 'Cena niedostępna'));
      tab.addEventListener('click', function () { selectBundle(bundle, tab); });
      tab.addEventListener('keydown', function (event) {
        let nextIndex = index;
        if (event.key === 'ArrowRight') nextIndex = (index + 1) % bundles.length;
        else if (event.key === 'ArrowLeft') nextIndex = (index + bundles.length - 1) % bundles.length;
        else if (event.key === 'Home') nextIndex = 0;
        else if (event.key === 'End') nextIndex = bundles.length - 1;
        else return;
        event.preventDefault();
        const nextTab = tabs.children[nextIndex];
        selectBundle(bundles[nextIndex], nextTab);
        nextTab.focus();
      });
      tabs.appendChild(tab);

      const option = createElement('button', 'shop-bundle-mobile-option');
      option.type = 'button';
      option.id = 'shop-bundle-mobile-option-' + index;
      option.dataset.bundleIndex = String(index);
      option.setAttribute('aria-controls', card.id);
      option.setAttribute('aria-pressed', 'false');
      if (!variant || !variant.availableForSale) {
        option.classList.add('is-unavailable');
        option.setAttribute('aria-label', bundle.tileTitle + ', niedostępny');
      }
      option.appendChild(createElement('span', 'shop-bundle-mobile-option-title', bundle.tileTitle));
      option.appendChild(createElement('span', 'shop-bundle-mobile-option-price', variant && variant.price ? formatPrice(variant.price) : 'Cena niedostępna'));
      // if (bundle.savingsText) {
      //   option.appendChild(createElement('span', 'shop-bundle-mobile-option-savings', bundle.savingsText));
      // }
      option.addEventListener('click', function () { selectBundle(bundle, option); });
      mobileOptions.appendChild(option);
    });

    const initialBundle = bundles.find(function (bundle) {
      return bundle.variant && bundle.variant.availableForSale;
    }) || bundles[0];
    const initialTab = tabs.children[bundles.indexOf(initialBundle)];
    selectBundle(initialBundle, initialTab);
    info.appendChild(contents);
    info.appendChild(purchaseBar);

    addButton.addEventListener('click', async function () {
      const selectedVariant = selectedBundle && selectedBundle.variant;
      if (!selectedVariant || !selectedVariant.availableForSale) return;
      try {
        await window.addToCart(selectedVariant.id, 1);
        setShopStatus('Dodano zestaw „' + selectedBundle.product.title + '” do koszyka.');
      } catch (error) {
        console.error('Nie udało się dodać zestawu do koszyka.', error);
        setShopStatus('Nie udało się zapisać koszyka. Sprawdź ustawienia przeglądarki i spróbuj ponownie.');
      }
    });

    gallery.appendChild(mainImageWrap);
    gallery.appendChild(bundleTags);
    card.appendChild(gallery);
    card.appendChild(info);
    shopBundlesContent.appendChild(tabs);
    shopBundlesContent.appendChild(card);
  }

  function renderProducts() {
    const bundleProducts = allProducts.filter(isBundleProduct);
    const shopProducts = allProducts.filter(function (product) { return !isBundleProduct(product); });
    const groups = splitProducts(shopProducts);
    if (groups.mainProduct) {
      renderSingleProductShowcase(groups.mainProduct);
    } else {
      shopGrid.classList.remove('is-single-showcase', 'is-single', 'is-pair');
      shopGrid.replaceChildren();
      shopGrid.setAttribute('aria-busy', 'false');
      shopGrid.appendChild(createElement('p', 'shop-empty', 'Główny produkt pojawi się tu wkrótce.'));
    }

    renderAccessories(groups.accessories);
    renderBundles(bundleProducts);
  }

  function setErrorState(error) {
    console.error('Nie udało się załadować produktów sklepu.', error);
    shopGrid.classList.remove('is-single-showcase', 'is-single', 'is-pair');
    shopGrid.replaceChildren();
    shopGrid.setAttribute('aria-busy', 'false');
    renderBundles([]);
    const message = createElement('div', 'shop-error');
    message.appendChild(createElement('p', '', 'Nie udało się teraz załadować produktów. Spróbuj ponownie za chwilę.'));
    const retry = createElement('button', 'btn sm shop-retry', 'Spróbuj ponownie');
    retry.type = 'button';
    retry.addEventListener('click', loadProducts);
    message.appendChild(retry);
    shopGrid.appendChild(message);
    renderAccessories([]);
    setShopStatus('');
  }

  async function loadProducts() {
    shopGrid.setAttribute('aria-busy', 'true');
    setShopStatus('Ładowanie produktów…');
    try {
      const result = await fetchProducts();
      allProducts = result.products;
      renderProducts();
      setShopStatus(allProducts.length + (allProducts.length === 1 ? ' produkt' : ' produktów'));
    } catch (error) {
      setErrorState(error);
    }
  }

  async function storefrontRequest(query, variables) {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Storefront-Access-Token': STOREFRONT_ACCESS_TOKEN
      },
      body: JSON.stringify({ query: query, variables: variables || {} })
    });

    if (!response.ok) {
      throw new Error('Shopify API zwróciło HTTP ' + response.status + '.');
    }

    const result = await response.json();
    if (result.errors && result.errors.length) {
      throw new Error(result.errors.map(function (error) { return error.message; }).join(' '));
    }
    return result.data;
  }

  function saveCartId(cartId) {
    if (cartId) localStorage.setItem(CART_STORAGE_KEY, cartId);
  }

  function getSavedCartId() {
    return localStorage.getItem(CART_STORAGE_KEY);
  }

  function removeSavedCartId() {
    localStorage.removeItem(CART_STORAGE_KEY);
  }

  async function cartCreate(merchandiseId, quantity) {
    const data = await storefrontRequest(
      `mutation CartCreate($input: CartInput!) {
        cartCreate(input: $input) {
          cart { ${cartFields} }
          userErrors { field message }
        }
      }`,
      { input: { lines: [{ merchandiseId: merchandiseId, quantity: quantity }] } }
    );
    const payload = data.cartCreate;
    if (payload.userErrors && payload.userErrors.length) {
      throw new Error(payload.userErrors.map(function (error) { return error.message; }).join(' '));
    }
    currentCart = payload.cart;
    saveCartId(currentCart.id);
    return currentCart;
  }

  async function cartLinesAdd(cartId, lines) {
    const data = await storefrontRequest(
      `mutation CartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) {
        cartLinesAdd(cartId: $cartId, lines: $lines) {
          cart { ${cartFields} }
          userErrors { field message }
        }
      }`,
      { cartId: cartId, lines: lines }
    );
    const payload = data.cartLinesAdd;
    if (payload.userErrors && payload.userErrors.length) {
      throw new Error(payload.userErrors.map(function (error) { return error.message; }).join(' '));
    }
    currentCart = payload.cart;
    return currentCart;
  }

  async function cartLinesUpdate(cartId, lines) {
    const data = await storefrontRequest(
      `mutation CartLinesUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
        cartLinesUpdate(cartId: $cartId, lines: $lines) {
          cart { ${cartFields} }
          userErrors { field message }
        }
      }`,
      { cartId: cartId, lines: lines }
    );
    const payload = data.cartLinesUpdate;
    if (payload.userErrors && payload.userErrors.length) {
      throw new Error(payload.userErrors.map(function (error) { return error.message; }).join(' '));
    }
    currentCart = payload.cart;
    return currentCart;
  }

  async function cartLinesRemove(cartId, lineIds) {
    const data = await storefrontRequest(
      `mutation CartLinesRemove($cartId: ID!, $lineIds: [ID!]!) {
        cartLinesRemove(cartId: $cartId, lineIds: $lineIds) {
          cart { ${cartFields} }
          userErrors { field message }
        }
      }`,
      { cartId: cartId, lineIds: lineIds }
    );
    const payload = data.cartLinesRemove;
    if (payload.userErrors && payload.userErrors.length) {
      throw new Error(payload.userErrors.map(function (error) { return error.message; }).join(' '));
    }
    currentCart = payload.cart;
    return currentCart;
  }

  async function cartDiscountCodesUpdate(cartId, discountCodes) {
    const data = await storefrontRequest(
      `mutation CartDiscountCodesUpdate($cartId: ID!, $discountCodes: [String!]!) {
        cartDiscountCodesUpdate(cartId: $cartId, discountCodes: $discountCodes) {
          cart { ${cartFields} }
          userErrors { field message }
        }
      }`,
      { cartId: cartId, discountCodes: discountCodes }
    );
    const payload = data.cartDiscountCodesUpdate;
    if (payload.userErrors && payload.userErrors.length) {
      throw new Error(payload.userErrors.map(function (error) { return error.message; }).join(' '));
    }
    currentCart = payload.cart;
    return currentCart;
  }

  async function fetchCart(cartId) {
    const data = await storefrontRequest(
      `query Cart($cartId: ID!) {
        cart(id: $cartId) { ${cartFields} }
      }`,
      { cartId: cartId }
    );
    currentCart = data.cart;
    if (!currentCart) removeSavedCartId();
    return currentCart;
  }

  function openCartDrawer() {
    if (!cartDrawer) return;
    cartDrawer.classList.add('is-open');
    cartDrawer.setAttribute('aria-hidden', 'false');
    if (cartOpenButton) cartOpenButton.setAttribute('aria-expanded', 'true');
    if (cartIconButton) cartIconButton.setAttribute('aria-expanded', 'true');
    const closeButton = cartDrawer.querySelector('.shop-cart-close');
    if (closeButton) closeButton.focus();
  }

  function closeCartDrawer() {
    if (!cartDrawer) return;
    cartDrawer.classList.remove('is-open');
    cartDrawer.setAttribute('aria-hidden', 'true');
    if (cartOpenButton) cartOpenButton.setAttribute('aria-expanded', 'false');
    if (cartIconButton) cartIconButton.setAttribute('aria-expanded', 'false');
  }

  function getCartLines(cart) {
    if (!cart || !cart.lines || !Array.isArray(cart.lines.edges)) return [];
    return cart.lines.edges.map(function (edge) { return edge.node; });
  }

  function updateCartCount(cart) {
    const count = getCartLines(cart).reduce(function (total, line) {
      return total + (Number(line.quantity) || 0);
    }, 0);
    const countElement = document.getElementById('shop-cart-count');
    const iconCountElement = document.getElementById('shop-cart-icon-count');
    if (countElement) {
      countElement.textContent = String(count);
      countElement.hidden = count === 0;
    }
    if (iconCountElement) {
      iconCountElement.textContent = String(count);
      iconCountElement.hidden = count === 0;
    }
    if (cartOpenButton) {
      const lastDigit = count % 10;
      const lastTwoDigits = count % 100;
      const productWord = count === 1
        ? 'produkt'
        : lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)
          ? 'produkty'
          : 'produktów';
      const countDescription = count + ' ' + productWord + ' w koszyku';
      if (window.innerWidth > 1050) {
        cartOpenButton.setAttribute('aria-label', count ? 'Kup teraz, ' + countDescription : 'Kup teraz');
      } else {
        cartOpenButton.setAttribute('aria-label', 'Kup teraz');
      }
    }
  }

  const mobileNavigationQuery = window.matchMedia('(max-width: 1050px)');
  if (mobileNavigationQuery.addEventListener) {
    mobileNavigationQuery.addEventListener('change', function () {
      updateCartCount(currentCart);
    });
  } else if (mobileNavigationQuery.addListener) {
    mobileNavigationQuery.addListener(function () {
      updateCartCount(currentCart);
    });
  }

  function setCartBusy(isBusy) {
    if (!cartContent) return;
    cartContent.setAttribute('aria-busy', isBusy ? 'true' : 'false');
  }

  function renderCart() {
    updateCartCount(currentCart);
    if (!cartContent) return;
    cartContent.replaceChildren();

    const lines = getCartLines(currentCart);
    if (!lines.length) {
      const empty = createElement('p', 'shop-cart-empty', 'Koszyk jest pusty.');
      const continueButton = createElement('button', 'btn shop-cart-continue', 'Kontynuuj zakupy');
      continueButton.type = 'button';
      continueButton.addEventListener('click', closeCartDrawer);
      cartContent.appendChild(empty);
      cartContent.appendChild(continueButton);
      return;
    }

    const list = createElement('div', 'shop-cart-lines');
    lines.forEach(function (line) {
      const merchandise = line.merchandise;
      const productTitle = merchandise && merchandise.product ? merchandise.product.title : 'Produkt';
      const variantTitle = merchandise && merchandise.title ? merchandise.title : '';

      const row = createElement('article', 'shop-cart-line');
      const imageWrap = createElement('div', 'shop-cart-line-image-wrap');
      const imageUrl = merchandise && merchandise.image ? safeImageUrl(merchandise.image.url) : '';
      if (imageUrl) {
        const image = createElement('img', 'shop-cart-line-image');
        image.src = imageUrl;
        image.alt = merchandise.image.altText || productTitle;
        image.loading = 'lazy';
        imageWrap.appendChild(image);
      } else {
        imageWrap.appendChild(createElement('span', 'shop-cart-line-placeholder', 'Brak zdjęcia'));
      }

      const details = createElement('div', 'shop-cart-line-details');
      details.appendChild(createElement('h3', 'shop-cart-line-title', productTitle));
      if (variantTitle && variantTitle !== 'Default Title') {
        details.appendChild(createElement('p', 'shop-cart-line-variant', variantTitle));
      }
      if (merchandise && merchandise.price) {
        details.appendChild(createElement('p', 'shop-cart-line-price', formatPrice(merchandise.price)));
      }

      const controls = createElement('div', 'shop-cart-line-controls');
      const minusButton = createElement('button', 'shop-cart-quantity-button', '−');
      minusButton.type = 'button';
      minusButton.setAttribute('aria-label', 'Zmniejsz ilość ' + productTitle);
      minusButton.disabled = line.quantity <= 1;
      minusButton.addEventListener('click', function () {
        updateCartLine(line.id, line.quantity - 1);
      });

      const quantity = createElement('span', 'shop-cart-quantity', String(line.quantity));
      quantity.setAttribute('aria-label', 'Ilość: ' + line.quantity);

      const plusButton = createElement('button', 'shop-cart-quantity-button', '+');
      plusButton.type = 'button';
      plusButton.setAttribute('aria-label', 'Zwiększ ilość ' + productTitle);
      plusButton.addEventListener('click', function () {
        updateCartLine(line.id, line.quantity + 1);
      });

      const stepper = createElement('div', 'shop-cart-quantity-stepper');
      stepper.appendChild(minusButton);
      stepper.appendChild(quantity);
      stepper.appendChild(plusButton);

      const removeButton = createElement('button', 'shop-cart-remove');
      removeButton.type = 'button';
      removeButton.setAttribute('aria-label', 'Usuń ' + productTitle);
      removeButton.title = 'Usuń';
      const removeIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      removeIcon.setAttribute('stroke', 'currentColor');
      removeIcon.setAttribute('fill', 'none');
      removeIcon.setAttribute('viewBox', '0 0 24 24');
      removeIcon.setAttribute('width', '18');
      removeIcon.setAttribute('height', '18');
      removeIcon.setAttribute('aria-hidden', 'true');
      [
        'M3 6h18',
        'M8 6V4h8v2',
        'M19 6l-1 14H6L5 6',
        'M10 10v6',
        'M14 10v6'
      ].forEach(function (pathData) {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', pathData);
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
        removeIcon.appendChild(path);
      });
      removeButton.appendChild(removeIcon);
      removeButton.addEventListener('click', function () {
        removeCartLine(line.id);
      });

      controls.appendChild(stepper);
      controls.appendChild(removeButton);
      details.appendChild(controls);
      row.appendChild(imageWrap);
      row.appendChild(details);
      list.appendChild(row);
    });

    cartContent.appendChild(list);

    const discount = createElement('form', 'shop-cart-discount');
    const discountLabel = createElement('label', '', 'Kod rabatowy');
    const discountInput = createElement('input', 'shop-cart-discount-input');
    discountInput.type = 'text';
    discountInput.name = 'discountCode';
    discountInput.placeholder = 'Wpisz kod';
    discountLabel.htmlFor = 'shop-cart-discount-code';
    discountInput.id = 'shop-cart-discount-code';
    const discountButton = createElement('button', 'btn sm shop-cart-discount-button', 'Zastosuj');
    discountButton.type = 'submit';
    discount.appendChild(discountLabel);
    discount.appendChild(discountInput);
    discount.appendChild(discountButton);
    discount.addEventListener('submit', function (event) {
      event.preventDefault();
      applyDiscount(discountInput.value);
    });
    cartContent.appendChild(discount);

    if (currentCart.discountCodes && currentCart.discountCodes.length) {
      const codes = currentCart.discountCodes.map(function (entry) {
        return entry.applicable ? entry.code : entry.code + ' (niedostępny)';
      }).join(', ');
      cartContent.appendChild(createElement('p', 'shop-cart-discount-status', 'Kody: ' + codes));
    }

    const summary = createElement('div', 'shop-cart-summary');
    const total = currentCart.cost && currentCart.cost.totalAmount
      ? formatPrice(currentCart.cost.totalAmount)
      : 'Cena niedostępna';
    summary.appendChild(createElement('span', 'shop-cart-total-label', 'Razem'));
    summary.appendChild(createElement('strong', 'shop-cart-total', total));
    cartContent.appendChild(summary);

    const checkoutButton = createElement('button', 'btn shop-cart-checkout', 'Przejdź do płatności');
    checkoutButton.type = 'button';
    checkoutButton.disabled = !currentCart.checkoutUrl;
    checkoutButton.addEventListener('click', function () {
      if (currentCart && currentCart.checkoutUrl) {
        window.location.assign(currentCart.checkoutUrl);
      }
    });
    cartContent.appendChild(checkoutButton);
  }

  async function updateCartLine(lineId, quantity) {
    if (!currentCart || quantity < 1) return;
    setCartBusy(true);
    try {
      currentCart = await cartLinesUpdate(currentCart.id, [{ id: lineId, quantity: quantity }]);
      renderCart();
    } catch (error) {
      console.error('Nie udało się zmienić ilości produktu w koszyku.', error);
      setShopStatus(error.message);
    } finally {
      setCartBusy(false);
    }
  }

  async function removeCartLine(lineId) {
    if (!currentCart) return;
    setCartBusy(true);
    try {
      currentCart = await cartLinesRemove(currentCart.id, [lineId]);
      renderCart();
    } catch (error) {
      console.error('Nie udało się usunąć produktu z koszyka.', error);
      setShopStatus(error.message);
    } finally {
      setCartBusy(false);
    }
  }

  async function applyDiscount(code) {
    if (!currentCart) return;
    const discountCodes = code.trim() ? [code.trim()] : [];
    setCartBusy(true);
    try {
      currentCart = await cartDiscountCodesUpdate(currentCart.id, discountCodes);
      renderCart();
    } catch (error) {
      console.error('Nie udało się zastosować kodu rabatowego.', error);
      setShopStatus(error.message);
    } finally {
      setCartBusy(false);
    }
  }

  async function restoreCart() {
    const cartId = getSavedCartId();
    if (!cartId) {
      currentCart = null;
      updateCartCount(null);
      renderCart();
      return;
    }
    try {
      currentCart = await fetchCart(cartId);
      renderCart();
    } catch (error) {
      removeSavedCartId();
      currentCart = null;
      renderCart();
      console.error('Nie udało się przywrócić koszyka Shopify.', error);
    }
  }

  if (cartOpenButton) {
    cartOpenButton.addEventListener('click', function (event) {
      if (window.innerWidth <= 1050) return;
      const hasItems = getCartLines(currentCart).some(function (line) {
        return Number(line.quantity) > 0;
      });
      if (hasItems) {
        event.preventDefault();
        openCartDrawer();
      }
    });
  }
  if (cartIconButton) {
    cartIconButton.addEventListener('click', openCartDrawer);
  }
  if (cartCloseButton) {
    cartCloseButton.addEventListener('click', closeCartDrawer);
  }
  if (cartOverlay) {
    cartOverlay.addEventListener('click', closeCartDrawer);
  }
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && cartDrawer && cartDrawer.classList.contains('is-open')) {
      closeCartDrawer();
    }
  });

  window.addToCart = async function (variantId, quantity) {
    if (typeof variantId !== 'string' || !variantId.trim()) {
      throw new TypeError('Identyfikator wariantu jest wymagany.');
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new RangeError('Ilość produktu musi być liczbą całkowitą większą od zera.');
    }

    const savedCartId = getSavedCartId();
    let cart = savedCartId ? await fetchCart(savedCartId) : null;
    if (!cart) {
      cart = await cartCreate(variantId, quantity);
    } else {
      cart = await cartLinesAdd(cart.id, [{ merchandiseId: variantId, quantity: quantity }]);
    }
    renderCart();
    openCartDrawer();
    window.dispatchEvent(new CustomEvent('shop:cart-updated', { detail: { cart: cart } }));
    return cart;
  };

  restoreCart();
  loadProducts();
})();
