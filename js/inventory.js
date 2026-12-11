export class Inventory {
  constructor(listElement) {
    this.items = [];
    this.listElement = listElement;
    this.render();
  }

  has(itemId) {
    return this.items.some((item) => item.id === itemId);
  }

  add(salvageable) {
    if (this.has(salvageable.id)) {
      return false;
    }

    this.items.push({
      id: salvageable.id,
      name: salvageable.componentName
    });
    this.render();
    return true;
  }

  remove(itemId) {
    const itemIndex = this.items.findIndex((item) => item.id === itemId);
    if (itemIndex === -1) {
      return false;
    }

    this.items.splice(itemIndex, 1);
    this.render();
    return true;
  }

  render() {
    this.listElement.replaceChildren();

    if (this.items.length === 0) {
      const emptyMessage = document.createElement("li");
      emptyMessage.className = "inventory-empty";
      emptyMessage.textContent = "No components collected";
      this.listElement.append(emptyMessage);
      return;
    }

    for (const item of this.items) {
      const listItem = document.createElement("li");
      listItem.textContent = item.name;
      this.listElement.append(listItem);
    }
  }
}
