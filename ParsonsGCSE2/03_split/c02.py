items = []
# start
item = input("Item (blank to finish): ")
while item != "":
    items.append(item)
    item = input("Item (blank to finish): ")
print("You need " + str(len(items)) + " items:")
for item in items:
    print("- " + item)
# end
