(function () {
  'use strict';

  const SHOPIFY_DOMAIN = 'aceiilab-polska-k5irssvy.myshopify.com';
  const STOREFRONT_ACCESS_TOKEN = 'f50a24157a4949ce8c4bf424a51dc2d4';
  const API_ENDPOINT = 'https://' + SHOPIFY_DOMAIN + '/api/2026-10/graphql.json';
  const SHOWCASE_VIDEO_URL = 'https://cdn.shopify.com/videos/c/o/v/08626167a99040af8aef9efb6739c5fe.mp4';
  const CART_STORAGE_KEY = 'aceiilab-cart-id';

  const mainProductContainer = document.getElementById('shop-main-product');
  const mainProductSkeleton = mainProductContainer && mainProductContainer.querySelector('[data-shop-main-skeleton]');
  const mainProductShowcase = mainProductContainer && mainProductContainer.querySelector('[data-shop-main-showcase]');
  const mainProductMessage = mainProductContainer && mainProductContainer.querySelector('[data-shop-main-message]');
  const mainProductMessageText = mainProductContainer && mainProductContainer.querySelector('[data-shop-main-message-text]');
  const mainProductRetryButton = mainProductContainer && mainProductContainer.querySelector('[data-shop-main-retry]');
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
  const policyDialog = document.getElementById('shop-policy-dialog');
  const policyCloseButton = document.getElementById('shop-policy-close');
  const policyTitle = document.getElementById('shop-policy-title');
  const policyBody = document.getElementById('shop-policy-body');
  const cartOpenButton = document.getElementById('shop-cart-open');
  const cartIconButton = document.getElementById('shop-cart-icon-btn');
  const cartDrawer = document.getElementById('shop-cart-drawer');
  const cartContent = document.getElementById('shop-cart-content');
  const cartCloseButton = cartDrawer && cartDrawer.querySelector('.shop-cart-close');
  const cartOverlay = cartDrawer && cartDrawer.querySelector('.shop-cart-overlay');
  const footerSocialGroup = document.querySelector('.footer-social-group');
  const footerSocialLinks = document.querySelector('.footer-social-links');

  if (!mainProductContainer) return;

  function setShopStatus(message) {
    if (shopStatus) shopStatus.textContent = message;
  }

  const productsQuery = `
    query ShopProducts @inContext(country: PL) {
      products(first: 100) {
        edges {
          node {
            id
            title
            description
            descriptionHtml
            productType
            tags
            bundleItems: metafield(namespace: "custom", key: "custom_sklad_zestawu") {
              value
            }
            images(first: 250) {
              edges {
                node {
                  url
                  altText
                }
              }
            }
            variants(first: 50) {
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
                  omnibusPrice: metafield(namespace: "custom", key: "omnibus_price") {
                    value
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

  const socialLinksQuery = `
    query SocialLinks {
      menu(handle: "social-links") {
        items {
          title
          url
        }
      }
    }
  `;

  if (footerSocialGroup && footerSocialLinks) loadSocialLinks();

  const policiesQuery = `
    query ShopPolicies {
      shop {
        privacyPolicy { title body url }
        termsOfService { title body url }
        refundPolicy { title body url }
        shippingPolicy { title body url }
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
            subtotalAmount {
              amount
              currencyCode
            }
            totalAmount {
              amount
              currencyCode
            }
          }
          discountAllocations {
            discountedAmount {
              amount
              currencyCode
            }
            ... on CartCodeDiscountAllocation {
              code
            }
            ... on CartAutomaticDiscountAllocation {
              title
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
    discountAllocations {
      discountedAmount {
        amount
        currencyCode
      }
      ... on CartCodeDiscountAllocation {
        code
      }
      ... on CartAutomaticDiscountAllocation {
        title
      }
    }
  `;

  let allProducts = [];
  let currentCart = null;
  let shopPoliciesPromise = null;
  let discountValidationDismissed = false;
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
    const data = await storefrontRequest(productsQuery);
    if (!data || !data.products) {
      throw new Error('Odpowiedź Shopify nie zawiera listy produktów.');
    }

    return {
      products: data.products.edges.map(function (edge) {
        const product = edge.node;
        const images = product.images.edges.map(function (imageEdge) { return imageEdge.node; });
        return {
          id: product.id,
          title: product.title,
          description: product.description,
          descriptionHtml: product.descriptionHtml,
          productType: product.productType,
          tags: product.tags,
          bundleItems: product.bundleItems,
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
              omnibusPrice: variant.omnibusPrice ? variant.omnibusPrice.value : '',
              availableForSale: variant.availableForSale
            };
          })
        };
      })
    };
  }

  function normalizeText(value) {
    return String(value || '').trim().toLowerCase();
  }

  function getProductCategory(product) {
    const productType = String(product.productType || '').toLowerCase().trim();
    if (productType === 'robot') return 'robots';
    if (productType.includes('akces') || productType.includes('accessor')) return 'accessories';
    return 'other';
  }

  function isBundleProduct(product) {
    return normalizeText(product.productType) === 'zestaw';
  }

  function splitProducts(products) {
    const mainProduct = products.find(function (product) {
      return getProductCategory(product) === 'robots';
    }) || null;
    const accessories = products.filter(function (product) {
      if (product === mainProduct) return false;
      return getProductCategory(product) === 'accessories';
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
      return !/^(?:badge:|info:|info_note:)/i.test(String(tag || '').trim());
    });
  }

  function appendProductTag(container, tag, baseClass) {
    const value = String(tag || '').trim();
    if (!value) return;
    container.appendChild(createElement('span', baseClass + ' shop-product-tag', value));
  }

  function getAutoTrustIcon(title) {
    const value = String(title || '').toLowerCase();
    if (/godzin|48|24|czas/.test(value)) return 'clock';
    if (/dostaw|wysyłk|kurier/.test(value)) return 'truck';
    if (/zwrot|wymian/.test(value)) return 'return';
    if (/gwarancj|serwis|bezpiecz/.test(value)) return 'shield';
    return 'check';
  }

  function getProductTrustInfo(product) {
    const result = { items: [], note: '' };
    if (!product || !Array.isArray(product.tags)) return result;

    product.tags.forEach(function (tag) {
      const value = String(tag || '').trim();
      if (/^info_note:/i.test(value)) {
        if (!result.note) result.note = value.slice(value.indexOf(':') + 1).trim();
        return;
      }
      if (!/^info:/i.test(value)) return;

      const parts = value.slice(value.indexOf(':') + 1).split('|').map(function (part) {
        return part.trim();
      });
      if (parts.length < 2) return;

      let iconType = 'svg';
      let iconValue;
      let title;
      let subtitle;
      if (parts.length === 2) {
        title = parts[0];
        subtitle = parts[1];
        iconValue = getAutoTrustIcon(title);
      } else {
        const iconSpec = parts[0];
        title = parts[1];
        subtitle = parts.slice(2).join('|').trim();
        if (/^(?:https?:\/\/|\/)/i.test(iconSpec)) {
          iconValue = safeTrustIconUrl(iconSpec);
          if (iconValue) iconType = 'image';
          else iconValue = getAutoTrustIcon(title);
        } else if (/^(?:truck|return|clock|shield|star|battery)$/i.test(iconSpec)) {
          iconValue = iconSpec.toLowerCase();
        } else if (iconSpec) {
          iconType = 'text';
          iconValue = iconSpec;
        } else {
          iconValue = getAutoTrustIcon(title);
        }
      }

      if (title) {
        result.items.push({
          iconType: iconType,
          iconValue: iconValue,
          title: title,
          subtitle: subtitle
        });
      }
    });

    return result;
  }

  function createTrustIconSvg(iconName) {
    const shapes = {
      clock: [
        { tag: 'circle', attributes: { cx: '12', cy: '12', r: '9' } },
        { tag: 'path', attributes: { d: 'M12 7v5l3 2' } }
      ],
      truck: [
        { tag: 'path', attributes: { d: 'M3 6h11v12H3z' } },
        { tag: 'path', attributes: { d: 'M14 10h4l3 3v5h-7z' } },
        { tag: 'circle', attributes: { cx: '7', cy: '18', r: '1.5' } },
        { tag: 'circle', attributes: { cx: '17', cy: '18', r: '1.5' } }
      ],
      return: [
        { tag: 'path', attributes: { d: 'M9 14 4 9l5-5' } },
        { tag: 'path', attributes: { d: 'M4 9h10a5 5 0 0 1 0 10h-2' } }
      ],
      shield: [
        { tag: 'path', attributes: { d: 'M12 3 19 6v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z' } },
        { tag: 'path', attributes: { d: 'm9 12 2 2 4-4' } }
      ],
      star: [
        { tag: 'path', attributes: { d: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3z' } }
      ],
      battery: [
        { tag: 'rect', attributes: { x: '3', y: '7', width: '17', height: '10', rx: '2' } },
        { tag: 'path', attributes: { d: 'M21 10v4M7 12h8' } }
      ],
      check: [
        { tag: 'circle', attributes: { cx: '12', cy: '12', r: '9' } },
        { tag: 'path', attributes: { d: 'm8 12 2.5 2.5L16 9' } }
      ]
    };
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '19');
    svg.setAttribute('height', '19');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.9');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    (shapes[iconName] || shapes.check).forEach(function (shape) {
      const element = document.createElementNS('http://www.w3.org/2000/svg', shape.tag);
      Object.keys(shape.attributes).forEach(function (attribute) {
        element.setAttribute(attribute, shape.attributes[attribute]);
      });
      svg.appendChild(element);
    });
    return svg;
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
    const benefitIndexes = new Map();
    function addBenefit(value, richHtml) {
      const text = String(value || '').trim();
      const key = text.toLowerCase();
      if (!text) return;
      if (benefitIndexes.has(key)) {
        const existing = benefits[benefitIndexes.get(key)];
        if (!existing.html && richHtml) existing.html = richHtml;
        return;
      }
      benefitIndexes.set(key, benefits.length);
      benefits.push({ text: text, html: richHtml || '' });
    }

    let descriptionText = String(product.description || '');
    if (parsedDescription) {
      const lists = Array.from(parsedDescription.body.querySelectorAll('ul'));
      lists.forEach(function (list) {
        Array.from(list.children).forEach(function (item) {
          if (item.tagName !== 'LI') return;
          const itemContent = item.cloneNode(true);
          itemContent.querySelectorAll('ul').forEach(function (nestedList) { nestedList.remove(); });
          addBenefit(itemContent.textContent, itemContent.innerHTML);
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

  function safeTrustIconUrl(value) {
    try {
      const url = new URL(value, window.location.href);
      if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
    } catch (error) {
      console.warn('Pominięto nieprawidłowy adres ikony korzyści produktu.', error);
    }
    return '';
  }

  let activeDialogDescriptionObserver = null;
  let activeDialogDescriptionResizeHandler = null;

  function openProductDialog(product) {
    if (!productDialog || !dialogContent || !dialogHeader || typeof productDialog.showModal !== 'function') return;
    if (activeDialogDescriptionObserver) {
      activeDialogDescriptionObserver.disconnect();
      activeDialogDescriptionObserver = null;
    }
    if (activeDialogDescriptionResizeHandler) {
      window.removeEventListener('resize', activeDialogDescriptionResizeHandler);
      activeDialogDescriptionResizeHandler = null;
    }

    dialogContent.replaceChildren(dialogHeader);
    const images = (Array.isArray(product.images) ? product.images : [])
      .map(function (image) {
        return { url: safeImageUrl(image.url), altText: image.altText || product.title };
      })
      .filter(function (image) { return Boolean(image.url); });

    const gallery = createElement(
      'div',
      'shop-dialog-media shop-dialog-gallery' + (images.length <= 1 ? ' is-single-image' : '')
    );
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
        const thumbnailsRow = createElement('div', 'shop-dialog-thumbs-row');
        thumbnailsRow.appendChild(previousButton);
        thumbnailsRow.appendChild(thumbnails);
        thumbnailsRow.appendChild(nextButton);
        gallery.appendChild(thumbnailsRow);
      }
    } else {
      imageWrap.appendChild(getProductCategory(product) === 'robots'
        ? createBundleImagePlaceholder()
        : createElement('span', 'shop-card-image-placeholder', 'Zdjęcie produktu wkrótce'));
    }

    const details = createElement('div', 'shop-dialog-details');
    details.appendChild(dialogHeader);
    const detailsContent = createElement('div', 'shop-dialog-details-scroll');
    details.appendChild(detailsContent);
    function updateDialogScrollOverflow() {
      if (window.innerWidth <= 820) {
        detailsContent.style.overflowY = '';
        return;
      }
      const overflow = detailsContent.scrollHeight - detailsContent.clientHeight;
      const bottomPadding = parseFloat(getComputedStyle(detailsContent).paddingBottom) || 0;
      detailsContent.style.overflowY = overflow > bottomPadding + 1 ? 'auto' : 'hidden';
    }
    detailsContent.appendChild(createElement('h2', 'shop-dialog-title', product.title));
    detailsContent.lastChild.id = 'shop-dialog-title';
    const displayTags = getDisplayTags(product);
    if (displayTags.length) {
      const tagList = createElement('div', 'shop-showcase-tags');
      displayTags.forEach(function (tag) {
        appendProductTag(tagList, tag, 'shop-showcase-tag');
      });
      detailsContent.appendChild(tagList);
    }
    const showcaseContent = extractShowcaseContent(product);
    let dialogDescription = null;
    let dialogDescriptionWrap = null;
    let dialogDescriptionToggle = null;
    const visibleBenefits = getProductCategory(product) === 'robots' ? [] : showcaseContent.benefits;
    const shouldRenderDescription = Boolean(
      showcaseContent.description || visibleBenefits.length || !showcaseContent.benefits.length
    );
    if (shouldRenderDescription) {
      dialogDescriptionWrap = createElement('div', 'shop-dialog-description-wrap');
      dialogDescriptionWrap.id = 'shop-dialog-description-content';
      if (showcaseContent.description || !showcaseContent.benefits.length) {
        dialogDescription = createElement('div', 'shop-dialog-description');
        appendSafeDescription(
          dialogDescription,
          product.descriptionHtml,
          showcaseContent.description || product.description || 'Brak dodatkowego opisu produktu.',
          true
        );
        dialogDescriptionWrap.appendChild(dialogDescription);
      }
      if (visibleBenefits.length) {
        const benefitList = createElement('ul', 'shop-dialog-benefits');
        visibleBenefits.forEach(function (benefit) {
          const item = createElement('li');
          appendSafeBenefitContent(item, benefit);
          benefitList.appendChild(item);
        });
        dialogDescriptionWrap.appendChild(benefitList);
      }
      detailsContent.appendChild(dialogDescriptionWrap);
      dialogDescriptionToggle = createElement('button', 'shop-dialog-description-toggle', 'Czytaj więcej');
      dialogDescriptionToggle.type = 'button';
      dialogDescriptionToggle.hidden = true;
      dialogDescriptionToggle.setAttribute('aria-expanded', 'false');
      dialogDescriptionToggle.setAttribute('aria-controls', dialogDescriptionWrap.id);
      dialogDescriptionToggle.addEventListener('click', function () {
        const isExpanded = dialogDescriptionToggle.getAttribute('aria-expanded') !== 'true';
        dialogDescriptionToggle.setAttribute('aria-expanded', String(isExpanded));
        updateDialogDescriptionCollapse();
      });
      detailsContent.appendChild(dialogDescriptionToggle);
    }

    function updateDialogDescriptionCollapse() {
      if (!dialogDescriptionWrap || !dialogDescriptionToggle) return;
      const styles = getComputedStyle(dialogDescription || dialogDescriptionWrap);
      const lineHeight = parseFloat(styles.lineHeight);
      const fontSize = parseFloat(styles.fontSize) || 15.5;
      const collapsedHeight = (Number.isFinite(lineHeight) ? lineHeight : fontSize * 1.6) * 4;
      const fullHeight = dialogDescriptionWrap.scrollHeight;
      const needsToggle = fullHeight > collapsedHeight + 1;
      const expanded = needsToggle && dialogDescriptionToggle.getAttribute('aria-expanded') === 'true';

      dialogDescriptionWrap.classList.toggle('is-collapsible', needsToggle);
      dialogDescriptionWrap.classList.toggle('is-expanded', expanded);
      dialogDescriptionWrap.style.maxHeight = needsToggle
        ? (expanded ? fullHeight : collapsedHeight) + 'px'
        : '';
      dialogDescriptionToggle.hidden = !needsToggle;
      dialogDescriptionToggle.setAttribute('aria-expanded', String(expanded));
      dialogDescriptionToggle.textContent = expanded ? 'Zwiń opis' : 'Czytaj więcej';
      updateDialogScrollOverflow();
    }

    const trustInfo = getProductTrustInfo(product);
    if (trustInfo.items.length) {
      const trustBox = createElement('section', 'shop-trust-box');
      const trustGrid = createElement('div', 'shop-trust-grid');
      trustInfo.items.forEach(function (item) {
        const trustItem = createElement('div', 'shop-trust-item');
        const icon = createElement('span', 'shop-trust-icon');
        icon.setAttribute('aria-hidden', 'true');
        if (item.iconType === 'image') {
          const iconImage = createElement('img');
          iconImage.src = item.iconValue;
          iconImage.alt = '';
          iconImage.loading = 'lazy';
          icon.appendChild(iconImage);
        } else if (item.iconType === 'text') {
          icon.textContent = item.iconValue;
        } else {
          icon.appendChild(createTrustIconSvg(item.iconValue));
        }

        const text = createElement('div', 'shop-trust-copy');
        text.appendChild(createElement('div', 'shop-trust-title', item.title));
        if (item.subtitle) text.appendChild(createElement('div', 'shop-trust-subtitle', item.subtitle));
        trustItem.appendChild(icon);
        trustItem.appendChild(text);
        trustGrid.appendChild(trustItem);
      });
      trustBox.appendChild(trustGrid);
      if (trustInfo.note) {
        trustBox.appendChild(createElement('p', 'shop-trust-footnote', trustInfo.note));
      }
      detailsContent.appendChild(trustBox);
    }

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
    const lowestPrice = createElement('p', 'shop-dialog-lowest-price');
    const purchaseRow = createElement('div', 'shop-dialog-purchase-row');
    function updateDialogPrice(variant) {
      const compareAtPrice = getCompareAtPrice(variant);
      price.textContent = variant ? formatPrice(variant.price) : 'Cena niedostępna';
      comparePrice.textContent = compareAtPrice ? formatPrice(compareAtPrice) : '';
      comparePrice.hidden = !compareAtPrice;
      priceLabel.hidden = !compareAtPrice;
      const omnibusPrice = variant && String(variant.omnibusPrice || '').trim();
      const lowestPriceValue = compareAtPrice && omnibusPrice
        ? { amount: omnibusPrice, currencyCode: variant.price.currencyCode }
        : compareAtPrice;
      lowestPrice.textContent = lowestPriceValue
        ? 'Najniższa cena z 30 dni przed obniżką: ' + formatPrice(lowestPriceValue)
        : '';
      lowestPrice.hidden = !lowestPriceValue;
    }
    priceRow.appendChild(price);
    priceRow.appendChild(comparePrice);
    priceBlock.appendChild(priceLabel);
    priceBlock.appendChild(priceRow);
    purchaseRow.appendChild(priceBlock);
    footer.appendChild(purchaseRow);
    updateDialogPrice(selectedVariant);

    if (variants.length > 1) {
      const firstOption = variants[0] && Array.isArray(variants[0].selectedOptions)
        ? variants[0].selectedOptions[0]
        : null;
      const optionName = firstOption && firstOption.name ? firstOption.name.trim() : 'Wariant';
      const isSizeOption = /^(rozmiar|size)$/i.test(optionName);
      const field = createElement('div', 'shop-variant-field');
      const label = createElement('label', '', optionName);
      label.id = 'shop-dialog-variant-label';
      function selectDialogVariant(index) {
        selectedVariant = variants[index] || null;
        updateDialogPrice(selectedVariant);
        updateDialogDescriptionCollapse();
        updateDialogScrollOverflow();
        addButton.disabled = !selectedVariant || !selectedVariant.availableForSale;
        addButton.textContent = addButton.disabled ? 'Niedostępny' : 'Dodaj do koszyka';
      }

      field.appendChild(label);
      if (isSizeOption) {
        const pills = createElement('div', 'shop-variant-pills');
        pills.setAttribute('role', 'radiogroup');
        pills.setAttribute('aria-label', 'Wybierz ' + optionName);
        pills.setAttribute('aria-labelledby', label.id);
        variants.forEach(function (variant, index) {
          const isSelected = index === initialVariantIndex;
          const pill = createElement('button', 'shop-variant-pill' + (isSelected ? ' is-selected' : ''), variant.title);
          pill.type = 'button';
          pill.disabled = !variant.availableForSale;
          pill.setAttribute('role', 'radio');
          pill.setAttribute('aria-checked', String(isSelected));
          pill.tabIndex = isSelected ? 0 : -1;
          pill.addEventListener('click', function () {
            Array.prototype.forEach.call(pills.children, function (optionPill, optionIndex) {
              const optionIsSelected = optionIndex === index;
              optionPill.classList.toggle('is-selected', optionIsSelected);
              optionPill.setAttribute('aria-checked', String(optionIsSelected));
              optionPill.tabIndex = optionIsSelected ? 0 : -1;
            });
            selectDialogVariant(index);
          });
          pill.addEventListener('keydown', function (event) {
            if (event.key !== 'ArrowRight' && event.key !== 'ArrowDown'
              && event.key !== 'ArrowLeft' && event.key !== 'ArrowUp') return;
            event.preventDefault();
            const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
            for (let offset = 1; offset <= variants.length; offset += 1) {
              const nextIndex = (index + direction * offset + variants.length) % variants.length;
              if (!variants[nextIndex].availableForSale) continue;
              pills.children[nextIndex].focus();
              pills.children[nextIndex].click();
              break;
            }
          });
          pills.appendChild(pill);
        });
        field.appendChild(pills);
      } else {
        const select = createElement('select', 'shop-variant-select');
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
          selectDialogVariant(Number(select.value));
        });
        field.appendChild(select);
      }
      detailsContent.appendChild(field);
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
    purchaseRow.appendChild(addButton);
    footer.appendChild(lowestPrice);
    details.appendChild(footer);
    dialogContent.appendChild(gallery);
    dialogContent.appendChild(details);

    dialogContent.scrollTop = 0;
    detailsContent.scrollTop = 0;
    productDialog.showModal();
    dialogContent.scrollTop = 0;
    detailsContent.scrollTop = 0;
    function updateDialogLayoutOnResize() {
      updateDialogDescriptionCollapse();
      updateDialogScrollOverflow();
    }
    function cleanupDialogLayoutOnResize() {
      window.removeEventListener('resize', updateDialogLayoutOnResize);
      productDialog.removeEventListener('close', cleanupDialogLayoutOnResize);
    }
    window.addEventListener('resize', updateDialogLayoutOnResize);
    productDialog.addEventListener('close', cleanupDialogLayoutOnResize);
    requestAnimationFrame(updateDialogScrollOverflow);
    if (dialogDescriptionWrap && dialogDescriptionToggle) {
      updateDialogDescriptionCollapse();
      let descriptionObserver = null;
      let descriptionResizeHandler = null;
      if (typeof ResizeObserver === 'function') {
        descriptionObserver = new ResizeObserver(updateDialogDescriptionCollapse);
        activeDialogDescriptionObserver = descriptionObserver;
        descriptionObserver.observe(dialogDescriptionWrap);
        descriptionObserver.observe(detailsContent);
      } else {
        descriptionResizeHandler = updateDialogDescriptionCollapse;
        activeDialogDescriptionResizeHandler = descriptionResizeHandler;
        window.addEventListener('resize', descriptionResizeHandler);
      }

      const cleanupDescriptionObserver = function () {
        if (descriptionObserver && activeDialogDescriptionObserver === descriptionObserver) {
          descriptionObserver.disconnect();
          activeDialogDescriptionObserver = null;
        }
        if (descriptionResizeHandler && activeDialogDescriptionResizeHandler === descriptionResizeHandler) {
          window.removeEventListener('resize', descriptionResizeHandler);
          activeDialogDescriptionResizeHandler = null;
        }
        productDialog.removeEventListener('close', cleanupDescriptionObserver);
      };
      productDialog.addEventListener('close', cleanupDescriptionObserver);
      requestAnimationFrame(updateDialogDescriptionCollapse);
    }
  }

  if (dialogCloseButton) {
    dialogCloseButton.addEventListener('click', function () { productDialog.close(); });
  }
  if (productDialog) {
    productDialog.addEventListener('click', function (event) {
      if (event.target === productDialog) productDialog.close();
    });
  }
  if (policyCloseButton && policyDialog) {
    policyCloseButton.addEventListener('click', function () { policyDialog.close(); });
  }
  if (policyDialog) {
    policyDialog.addEventListener('click', function (event) {
      if (event.target === policyDialog) policyDialog.close();
    });
  }
  document.querySelectorAll('[data-shop-policy]').forEach(function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      openShopPolicy(link.getAttribute('data-shop-policy'), link.textContent.trim());
    });
  });

  async function openShopPolicy(policyKey, linkLabel) {
    if (!policyDialog || !policyTitle || !policyBody) return;
    policyTitle.textContent = linkLabel;
    policyBody.textContent = 'Ładowanie dokumentu…';
    policyDialog.showModal();

    try {
      if (!shopPoliciesPromise) {
        shopPoliciesPromise = storefrontRequest(policiesQuery).then(function (data) {
          if (!data || !data.shop) throw new Error('Shopify API nie zwróciło dokumentów sklepu.');
          return data.shop;
        });
      }
      const policies = await shopPoliciesPromise;
      const policy = policies[policyKey];
      if (policy && typeof policy.body === 'string' && policy.body.trim()) {
        policyTitle.textContent = policy.title || linkLabel;
        policyBody.replaceChildren();
        appendSafeDescription(policyBody, policy.body, '', false);
      } else {
        policyBody.textContent = 'Dokument jest w trakcie aktualizacji.';
      }
    } catch (error) {
      shopPoliciesPromise = null;
      console.error('Nie udało się pobrać dokumentu polityki sklepu.', error);
      policyBody.textContent = 'Dokument jest w trakcie aktualizacji.';
    }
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

  function showMainProductMessage(message, showRetry) {
    if (!mainProductSkeleton || !mainProductShowcase || !mainProductMessage || !mainProductMessageText || !mainProductRetryButton) {
      throw new Error('Brakuje elementów stałego widoku głównego produktu.');
    }

    mainProductSkeleton.hidden = true;
    mainProductShowcase.hidden = true;
    mainProductMessage.hidden = false;
    mainProductMessageText.textContent = message;
    mainProductRetryButton.hidden = !showRetry;
  }

  function renderMainProduct(product) {
    if (!mainProductSkeleton || !mainProductShowcase || !mainProductMessage) {
      throw new Error('Brakuje elementów stałego widoku głównego produktu.');
    }

    const video = mainProductShowcase.querySelector('[data-shop-main-video]');
    const muteButton = mainProductShowcase.querySelector('[data-shop-main-mute]');
    const badge = mainProductShowcase.querySelector('[data-shop-main-badge]');
    const badgeLabel = mainProductShowcase.querySelector('[data-shop-main-badge-label]');
    const title = mainProductShowcase.querySelector('[data-shop-main-title]');
    const tagsElement = mainProductShowcase.querySelector('[data-shop-main-tags]');
    const description = mainProductShowcase.querySelector('[data-shop-main-description]');
    const priceLabel = mainProductShowcase.querySelector('[data-shop-main-price-label]');
    const priceRow = mainProductShowcase.querySelector('[data-shop-main-price-row]');
    const price = mainProductShowcase.querySelector('[data-shop-main-price]');
    const comparePrice = mainProductShowcase.querySelector('[data-shop-main-compare-price]');
    const benefits = mainProductShowcase.querySelector('[data-shop-main-benefits]');
    const variantField = mainProductShowcase.querySelector('[data-shop-main-variant-field]');
    const addButton = mainProductShowcase.querySelector('[data-shop-main-add]');
    const detailsButton = mainProductShowcase.querySelector('[data-shop-main-details]');
    const mainImage = mainProductShowcase.querySelector('[data-shop-main-image]');
    const placeholder = mainProductShowcase.querySelector('[data-shop-main-placeholder]');
    const thumbnails = mainProductShowcase.querySelector('[data-shop-main-thumbnails]');

    if (!video || !muteButton || !badge || !badgeLabel || !title || !tagsElement || !description
      || !priceLabel || !priceRow || !price || !comparePrice || !benefits
      || !variantField || !addButton || !detailsButton || !mainImage || !placeholder || !thumbnails) {
      throw new Error('Stały widok głównego produktu jest niekompletny.');
    }

    mainProductSkeleton.hidden = true;
    mainProductMessage.hidden = true;
    mainProductShowcase.hidden = false;
    mainProductContainer.setAttribute('aria-busy', 'false');

    video.src = SHOWCASE_VIDEO_URL;
    video.setAttribute('aria-label', 'Film prezentujący produkt ' + product.title);
    video.muted = true;
    muteButton.setAttribute('aria-label', 'Włącz dźwięk');
    muteButton.setAttribute('aria-pressed', 'false');
    muteButton.replaceChildren(createShowcaseSpeakerIcon(true));
    muteButton.onclick = function () {
      video.muted = !video.muted;
      muteButton.setAttribute('aria-label', video.muted ? 'Włącz dźwięk' : 'Wycisz dźwięk');
      muteButton.setAttribute('aria-pressed', video.muted ? 'false' : 'true');
      muteButton.replaceChildren(createShowcaseSpeakerIcon(video.muted));
    };

    const badgeText = getProductBadge(product);
    badge.hidden = !badgeText;
    badgeLabel.textContent = badgeText;
    title.textContent = product.title;

    tagsElement.replaceChildren();
    getDisplayTags(product).forEach(function (tag) {
      appendProductTag(tagsElement, tag, 'shop-showcase-tag');
    });
    tagsElement.hidden = !tagsElement.childNodes.length;

    const showcaseContent = extractShowcaseContent(product);
    description.textContent = showcaseContent.description || 'Poznaj szczegóły produktu i wybierz wariant dopasowany do swojego treningu.';

    const variants = product.variants || [];
    const firstAvailableVariantIndex = variants.findIndex(function (variant) { return variant.availableForSale; });
    const initialVariantIndex = firstAvailableVariantIndex === -1 ? 0 : firstAvailableVariantIndex;
    let selectedVariant = variants[initialVariantIndex] || null;

    function updateShowcasePrice(variant) {
      const compareAtPrice = getCompareAtPrice(variant);
      price.textContent = variant ? formatPrice(variant.price) : 'Cena niedostępna';
      comparePrice.textContent = compareAtPrice ? formatPrice(compareAtPrice) : '';
      comparePrice.hidden = !compareAtPrice;
      priceRow.classList.toggle('is-discounted', Boolean(compareAtPrice));
      priceLabel.textContent = compareAtPrice ? 'Cena promocyjna' : 'Cena';
    }
    updateShowcasePrice(selectedVariant);

    benefits.replaceChildren();
    showcaseContent.benefits.forEach(function (benefit) {
      const item = createElement('li', '');
      const check = createElement('span', 'shop-showcase-benefit-check', '✓');
      check.setAttribute('aria-hidden', 'true');
      item.appendChild(check);
      const benefitText = createElement('span');
      appendSafeBenefitContent(benefitText, benefit);
      item.appendChild(benefitText);
      benefits.appendChild(item);
    });
    benefits.hidden = !benefits.childNodes.length;

    variantField.hidden = true;

    addButton.disabled = !selectedVariant || !selectedVariant.availableForSale;
    addButton.textContent = addButton.disabled ? 'Niedostępny' : 'Dodaj do koszyka';
    addButton.onclick = async function () {
      if (!selectedVariant || !selectedVariant.availableForSale) return;
      try {
        await window.addToCart(selectedVariant.id, 1);
        setShopStatus('Dodano „' + product.title + '” do koszyka.');
      } catch (error) {
        console.error('Nie udało się dodać produktu do koszyka.', error);
        setShopStatus('Nie udało się zapisać koszyka. Sprawdź ustawienia przeglądarki i spróbuj ponownie.');
      }
    };
    detailsButton.onclick = function () { openProductDialog(product); };

    const images = (product.images || []).map(function (image) {
      return { url: safeImageUrl(image.url), altText: image.altText || product.title };
    }).filter(function (image) { return Boolean(image.url); });
    thumbnails.replaceChildren();
    placeholder.replaceChildren();
    if (images.length) {
      mainImage.hidden = false;
      mainImage.src = images[0].url;
      mainImage.alt = images[0].altText;
      placeholder.hidden = true;
      if (images.length > 1) {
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
      }
      thumbnails.hidden = images.length <= 1;
    } else {
      mainImage.removeAttribute('src');
      mainImage.alt = '';
      mainImage.hidden = true;
      placeholder.appendChild(createBundleImagePlaceholder());
      placeholder.hidden = false;
      thumbnails.hidden = true;
    }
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

  function getBundleItems(product) {
    const metafieldValue = product.bundleItems && String(product.bundleItems.value || '').trim();
    if (!metafieldValue) return [];

    let items;
    try {
      items = JSON.parse(metafieldValue);
    } catch (error) {
      console.warn('Nie udało się odczytać listy składu zestawu z custom.custom_sklad_zestawu.', error);
      return [];
    }

    if (!Array.isArray(items)) {
      console.warn('Metafield custom.custom_sklad_zestawu nie zawiera listy tekstów.');
      return [];
    }

    return items
      .filter(function (item) { return typeof item === 'string'; })
      .map(function (item) { return item.trim(); })
      .filter(Boolean);
  }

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

  function appendSafeBenefitContent(container, benefit) {
    if (benefit.html) appendSafeDescription(container, benefit.html, benefit.text, false);
    else container.textContent = benefit.text;
  }

  function appendSafeDescription(container, descriptionHtml, description, omitLists) {
    const content = String(descriptionHtml || '').trim();
    if (!content) {
      const fallback = String(description || '').trim();
      if (fallback) container.textContent = fallback;
      return;
    }

    const allowedTags = ['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'UL', 'OL', 'LI', 'A'];
    const parsed = new DOMParser().parseFromString(content, 'text/html');
    if (omitLists) parsed.body.querySelectorAll('ul, ol').forEach(function (list) { list.remove(); });
    function copyNode(parent, node) {
      if (node.nodeType === Node.TEXT_NODE) {
        parent.appendChild(document.createTextNode(node.nodeValue));
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;

      const tagName = node.tagName.toUpperCase();
      if (
        omitLists &&
        /^(?:P|DIV|H[1-6])$/.test(tagName) &&
        /^\s*(?:✓|[-•])\s*\S/.test(node.textContent || '')
      ) return;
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
            console.warn('Pominięto nieprawidłowy odnośnik w opisie.', error);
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
    const contents = createElement('div', 'shop-bundles-details');
    const descriptionText = createElement('div', 'shop-bundles-description-text');
    contents.appendChild(descriptionText);
    const composition = createElement('section', 'shop-bundles-description');
    composition.hidden = true;
    composition.appendChild(createElement('h4', 'shop-bundles-description-title', 'W skład wybranego zestawu wchodzi:'));
    const compositionList = createElement('ul', 'shop-bundles-composition-list');
    composition.appendChild(compositionList);
    contents.appendChild(composition);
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
      descriptionText.replaceChildren();
      appendSafeDescription(
        descriptionText,
        bundle.product.descriptionHtml,
        bundle.product.description,
        true
      );
      descriptionText.hidden = !descriptionText.textContent.trim();
      compositionList.replaceChildren();
      const bundleItems = getBundleItems(bundle.product);
      bundleItems.forEach(function (item) {
        compositionList.appendChild(createElement('li', '', item));
      });
      composition.hidden = !bundleItems.length;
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
        appendProductTag(bundleTags, tag, tagClass);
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
      const optionPriceRow = createElement('span', 'shop-bundle-mobile-option-price-row');
      optionPriceRow.appendChild(createElement('span', 'shop-bundle-mobile-option-price', variant && variant.price ? formatPrice(variant.price) : 'Cena niedostępna'));
      if (bundle.savingsText) {
        optionPriceRow.appendChild(createElement('span', 'shop-bundle-mobile-option-savings', bundle.savingsText));
      }
      option.appendChild(optionPriceRow);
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
      renderMainProduct(groups.mainProduct);
    } else {
      showMainProductMessage('Główny produkt pojawi się tu wkrótce.', false);
      mainProductContainer.setAttribute('aria-busy', 'false');
    }

    renderAccessories(groups.accessories);
    renderBundles(bundleProducts);
  }

  function setErrorState(error) {
    console.error('Nie udało się załadować produktów sklepu.', error);
    showMainProductMessage('Nie udało się teraz załadować produktów. Spróbuj ponownie za chwilę.', true);
    mainProductContainer.setAttribute('aria-busy', 'false');
    renderBundles([]);
    renderAccessories([]);
    setShopStatus('');
  }

  async function loadProducts() {
    mainProductContainer.setAttribute('aria-busy', 'true');
    mainProductSkeleton.hidden = false;
    mainProductShowcase.hidden = true;
    mainProductMessage.hidden = true;
    mainProductRetryButton.hidden = true;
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

  function createSocialIcon(iconType) {
    const namespace = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(namespace, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.5');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');

    function appendShape(tagName, attributes) {
      const shape = document.createElementNS(namespace, tagName);
      Object.keys(attributes).forEach(function (name) {
        shape.setAttribute(name, attributes[name]);
      });
      svg.appendChild(shape);
    }

    if (iconType === 'instagram') {
      appendShape('rect', { x: '2.5', y: '2.5', width: '11', height: '11', rx: '3' });
      appendShape('circle', { cx: '8', cy: '8', r: '2.5' });
      appendShape('circle', { cx: '11.6', cy: '4.5', r: '0.6', fill: 'currentColor', stroke: 'none' });
    } else if (iconType === 'youtube') {
      appendShape('rect', { x: '1.5', y: '3.5', width: '13', height: '9', rx: '2' });
      appendShape('path', { d: 'M6.5 5.8 10.5 8l-4 2.2z', fill: 'currentColor', stroke: 'none' });
    } else if (iconType === 'tiktok') {
      appendShape('path', { d: 'M9.3 2.2v7.1a2.1 2.1 0 1 1-1.8-2.1v2a.5.5 0 1 0-.2 1 0.5.5 0 0 0 .5-.5V2.2h1.5c.2 1.4 1 2.3 2.5 2.6v1.7a5.4 5.4 0 0 1-2.5-1z' });
    } else if (iconType === 'facebook') {
      appendShape('path', {
        d: 'M9.2 14.2V8.7h1.9l.3-2.1H9.2V5.3c0-.6.2-1 1-1h1.3V2.4c-.5-.1-1.1-.2-1.7-.2-1.9 0-3.2 1.2-3.2 3.3v1.1H4.8v2.1h1.8v5.5z',
        fill: 'currentColor',
        stroke: 'none'
      });
    } else {
      appendShape('circle', { cx: '8', cy: '8', r: '6.2' });
      appendShape('path', { d: 'M1.9 8h12.2M8 1.8a9.5 9.5 0 0 1 0 12.4M8 1.8a9.5 9.5 0 0 0 0 12.4' });
    }

    svg.classList.add('footer-social-icon');
    return svg;
  }

  function getSocialIconType(title, url) {
    const value = title.toLowerCase() + ' ' + url.toLowerCase();
    if (value.includes('instagram')) return 'instagram';
    if (value.includes('youtube') || value.includes('youtu.be')) return 'youtube';
    if (value.includes('tiktok')) return 'tiktok';
    if (value.includes('facebook') || /(^|[^a-z0-9])fb([^a-z0-9]|$)/.test(value)) return 'facebook';
    return 'link';
  }

  function getSafeSocialUrl(value) {
    try {
      const url = new URL(value, window.location.href);
      if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
    } catch (error) {
      console.warn('Pominięto nieprawidłowy adres linku społecznościowego.', error);
    }
    return '';
  }

  async function loadSocialLinks() {
    try {
      const data = await storefrontRequest(socialLinksQuery);
      const items = data && data.menu && Array.isArray(data.menu.items) ? data.menu.items : [];
      const fragment = document.createDocumentFragment();

      items.forEach(function (item) {
        if (!item || typeof item.title !== 'string' || typeof item.url !== 'string') return;
        const title = item.title.trim();
        const url = getSafeSocialUrl(item.url);
        if (!title || !url) return;

        const link = createElement('a', '', '');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.setAttribute('aria-label', title);
        link.appendChild(createSocialIcon(getSocialIconType(title, url)));
        fragment.appendChild(link);
      });

      if (!fragment.childNodes.length) {
        footerSocialGroup.hidden = true;
        footerSocialLinks.replaceChildren();
        return;
      }

      footerSocialLinks.replaceChildren(fragment);
      footerSocialGroup.hidden = false;
    } catch (error) {
      footerSocialGroup.hidden = true;
      footerSocialLinks.replaceChildren();
      console.error('Nie udało się pobrać menu linków społecznościowych.', error);
    }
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

      const lineSubtotal = line.cost && line.cost.subtotalAmount;
      const lineTotal = line.cost && line.cost.totalAmount;
      const lineSubtotalAmount = lineSubtotal ? Number(lineSubtotal.amount) : NaN;
      const lineTotalAmount = lineTotal ? Number(lineTotal.amount) : NaN;
      const hasLineDiscount = Number.isFinite(lineSubtotalAmount)
        && Number.isFinite(lineTotalAmount)
        && lineSubtotalAmount > lineTotalAmount;
      if (hasLineDiscount) {
        const prices = createElement('div', 'shop-cart-line-prices');
        prices.setAttribute('aria-live', 'polite');
        const previousPrice = createElement('del', 'shop-cart-line-price-before', formatPrice(lineSubtotal));
        const discountedPrice = createElement(
          'strong',
          lineTotalAmount === 0 ? 'shop-cart-line-price shop-cart-line-price-free' : 'shop-cart-line-price',
          lineTotalAmount === 0 ? 'Gratis (' + formatPrice(lineTotal) + ')' : formatPrice(lineTotal)
        );
        prices.appendChild(previousPrice);
        prices.appendChild(discountedPrice);
        details.appendChild(prices);

        const lineAllocations = Array.isArray(line.discountAllocations) ? line.discountAllocations : [];
        const allocationAmount = lineAllocations.reduce(function (total, allocation) {
          const amount = Number(allocation.discountedAmount && allocation.discountedAmount.amount);
          return total + (Number.isFinite(amount) ? amount : 0);
        }, 0);
        const discountAmount = allocationAmount > 0 ? allocationAmount : lineSubtotalAmount - lineTotalAmount;
        const discountNames = Array.from(new Set(lineAllocations
          .map(function (allocation) { return allocation.code || allocation.title; })
          .filter(Boolean)
          .map(function (name) { return name.toUpperCase(); })));
        const lineDiscount = createElement('div', 'shop-cart-line-discount');
        lineDiscount.setAttribute('aria-live', 'polite');
        const tagIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        tagIcon.setAttribute('viewBox', '0 0 24 24');
        tagIcon.setAttribute('width', '15');
        tagIcon.setAttribute('height', '15');
        tagIcon.setAttribute('fill', 'none');
        tagIcon.setAttribute('stroke', '#059669');
        tagIcon.setAttribute('stroke-width', '2.2');
        tagIcon.setAttribute('aria-hidden', 'true');
        const tagPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        tagPath.setAttribute('d', 'M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z');
        tagPath.setAttribute('stroke-linecap', 'round');
        tagPath.setAttribute('stroke-linejoin', 'round');
        tagIcon.appendChild(tagPath);
        lineDiscount.appendChild(tagIcon);
        lineDiscount.appendChild(document.createTextNode(
          (discountNames.length ? discountNames.join(', ') : 'Rabat')
          + ' (-' + formatPrice({
            amount: String(discountAmount),
            currencyCode: lineTotal.currencyCode
          }) + ')'
        ));
        details.appendChild(lineDiscount);
      } else if (merchandise && merchandise.price) {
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

    const discountSection = createElement('section', 'shop-cart-discount-section');
    const discountCodes = Array.isArray(currentCart.discountCodes) ? currentCart.discountCodes : [];
    const invalidDiscount = !discountValidationDismissed
      ? discountCodes.find(function (entry) { return entry.applicable === false; })
      : null;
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
    let discountValidationMessage = null;
    discountInput.addEventListener('input', function () {
      discountValidationDismissed = true;
      discountInput.classList.remove('is-invalid');
      discountInput.removeAttribute('aria-invalid');
      if (discountValidationMessage) {
        discountValidationMessage.remove();
        discountValidationMessage = null;
      }
    });
    discount.addEventListener('submit', function (event) {
      event.preventDefault();
      applyDiscount(discountInput.value);
    });
    discountSection.appendChild(discount);

    if (invalidDiscount) {
      discountInput.value = invalidDiscount.code;
      discountInput.classList.add('is-invalid');
      discountInput.setAttribute('aria-invalid', 'true');
      discountValidationMessage = createElement('div', 'shop-cart-discount-error');
      discountValidationMessage.setAttribute('aria-live', 'polite');
      const infoIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      infoIcon.setAttribute('viewBox', '0 0 24 24');
      infoIcon.setAttribute('width', '15');
      infoIcon.setAttribute('height', '15');
      infoIcon.setAttribute('fill', 'none');
      infoIcon.setAttribute('stroke', '#f43f5e');
      infoIcon.setAttribute('stroke-width', '2.2');
      infoIcon.setAttribute('aria-hidden', 'true');
      const infoCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      infoCircle.setAttribute('cx', '12');
      infoCircle.setAttribute('cy', '12');
      infoCircle.setAttribute('r', '9');
      infoIcon.appendChild(infoCircle);
      const infoPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      infoPath.setAttribute('stroke-linecap', 'round');
      infoPath.setAttribute('d', 'M12 8v4m0 4h.01');
      infoIcon.appendChild(infoPath);
      discountValidationMessage.appendChild(infoIcon);
      discountValidationMessage.appendChild(document.createTextNode('Kod '));
      discountValidationMessage.appendChild(createElement('strong', '', invalidDiscount.code.toUpperCase()));
      discountValidationMessage.appendChild(document.createTextNode(
        ' nie dotyczy produktów w koszyku lub wygasł.'
      ));
      discountSection.appendChild(discountValidationMessage);
    } else {
      discountInput.removeAttribute('aria-invalid');
    }

    if (discountCodes.length) {
      const discountStatus = createElement('div', 'shop-cart-discount-status');
      discountStatus.setAttribute('aria-live', 'polite');
      discountCodes.forEach(function (entry) {
        if (entry.applicable !== true) return;
        const chip = createElement('div', 'shop-cart-code-chip is-applicable');
        chip.appendChild(createElement('span', 'shop-cart-code-icon', '✓'));
        chip.appendChild(createElement('strong', 'shop-cart-code-name', entry.code.toUpperCase()));

        const removeCodeButton = createElement('button', 'shop-cart-code-remove', '✕');
        removeCodeButton.type = 'button';
        removeCodeButton.setAttribute('aria-label', 'Usuń kod rabatowy ' + entry.code);
        removeCodeButton.title = 'Usuń kod ' + entry.code;
        removeCodeButton.addEventListener('click', function () {
          applyDiscount('', entry.code);
        });
        chip.appendChild(removeCodeButton);
        discountStatus.appendChild(chip);
      });
      if (discountStatus.childElementCount) discountSection.appendChild(discountStatus);
    }
    cartContent.appendChild(discountSection);

    const summary = createElement('div', 'shop-cart-summary');
    const cartSubtotal = currentCart.cost && currentCart.cost.subtotalAmount;
    const cartTotal = currentCart.cost && currentCart.cost.totalAmount;
    const cartSubtotalAmount = cartSubtotal ? Number(cartSubtotal.amount) : NaN;
    const lineDiscountAmount = lines.reduce(function (lineTotal, line) {
      const allocations = Array.isArray(line.discountAllocations) ? line.discountAllocations : [];
      return lineTotal + allocations.reduce(function (allocationTotal, allocation) {
        const amount = Number(allocation.discountedAmount && allocation.discountedAmount.amount);
        return allocationTotal + (Number.isFinite(amount) ? amount : 0);
      }, 0);
    }, 0);
    const cartAllocations = Array.isArray(currentCart.discountAllocations)
      ? currentCart.discountAllocations
      : [];
    const cartAllocatedDiscountAmount = cartAllocations.reduce(function (total, allocation) {
      const amount = Number(allocation.discountedAmount && allocation.discountedAmount.amount);
      return total + (Number.isFinite(amount) ? amount : 0);
    }, 0);
    const orderDiscount = Math.max(0, cartAllocatedDiscountAmount);
    const totalSavingsAmount = lineDiscountAmount + cartAllocatedDiscountAmount;
    if (orderDiscount > 0 && Number.isFinite(cartSubtotalAmount)) {
      const subtotalRow = createElement('div', 'shop-cart-summary-row');
      subtotalRow.appendChild(createElement('span', 'shop-cart-total-label', 'Suma częściowa'));
      subtotalRow.appendChild(createElement(
        'span',
        'shop-cart-summary-value',
        formatPrice(cartSubtotal)
      ));
      summary.appendChild(subtotalRow);
    }

    if (orderDiscount > 0) {
      const cartDiscountNames = Array.from(new Set(cartAllocations
        .map(function (allocation) { return allocation.code || allocation.title; })
        .filter(Boolean)));
      const discountLabel = 'Rabat na zamówienie'
        + (cartDiscountNames.length ? ' (' + cartDiscountNames.join(', ').toUpperCase() + ')' : '');
      const discountRow = createElement('div', 'shop-cart-summary-row shop-cart-summary-discount');
      discountRow.setAttribute('aria-live', 'polite');
      discountRow.appendChild(createElement('span', 'shop-cart-total-label', discountLabel));
      discountRow.appendChild(createElement(
        'strong',
        'shop-cart-summary-value',
        '-' + formatPrice({
          amount: String(orderDiscount),
          currencyCode: cartSubtotal.currencyCode
        })
      ));
      summary.appendChild(discountRow);
    }

    const totalRow = createElement(
      'div',
      orderDiscount > 0
        ? 'shop-cart-summary-row shop-cart-summary-total'
        : 'shop-cart-summary-row shop-cart-summary-total is-first'
    );
    const total = cartTotal ? formatPrice(cartTotal) : 'Cena niedostępna';
    totalRow.appendChild(createElement('span', 'shop-cart-total-label', 'Razem'));
    totalRow.appendChild(createElement('strong', 'shop-cart-total', total));
    summary.appendChild(totalRow);

    if (totalSavingsAmount > 0 && (orderDiscount === 0 || lineDiscountAmount > 0)) {
      const savingsRow = createElement('div', 'shop-cart-summary-row shop-cart-summary-savings');
      savingsRow.appendChild(createElement('span', 'shop-cart-total-label', 'Oszczędności łącznie'));
      savingsRow.appendChild(createElement('strong', 'shop-cart-summary-value', formatPrice({
        amount: String(totalSavingsAmount),
        currencyCode: cartSubtotal.currencyCode
      })));
      summary.appendChild(savingsRow);
    }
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

  async function applyDiscount(code, codeToRemove) {
    if (!currentCart || (!codeToRemove && !code.trim())) return;
    const existingCodes = Array.isArray(currentCart.discountCodes)
      ? currentCart.discountCodes
        .filter(function (entry) { return entry.applicable !== false; })
        .map(function (entry) { return entry.code; })
      : [];
    let discountCodes;
    if (codeToRemove) {
      const codeToRemoveNormalized = codeToRemove.trim().toLowerCase();
      discountCodes = existingCodes.filter(function (existingCode) {
        return existingCode.trim().toLowerCase() !== codeToRemoveNormalized;
      });
    } else {
      const newCode = code.trim();
      discountCodes = newCode ? existingCodes.slice() : [];
      if (newCode && !discountCodes.some(function (existingCode) {
        return existingCode.toLowerCase() === newCode.toLowerCase();
      })) {
        discountCodes.push(newCode);
      }
    }
    setCartBusy(true);
    try {
      currentCart = await cartDiscountCodesUpdate(currentCart.id, discountCodes);
      discountValidationDismissed = false;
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

  if (mainProductRetryButton) {
    mainProductRetryButton.addEventListener('click', loadProducts);
  }

  restoreCart();
  loadProducts();
})();
