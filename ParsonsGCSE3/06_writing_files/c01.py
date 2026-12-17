items = ["eggs", "milk", "bread", "apples"]
# start
file = open("shopping.txt", "w")
for item in items:
    file.write(item + "\n")
file.close()
    file.write(item) #distractor
file.write(items) #distractor
# end
print("Saved " + str(len(items)) + " items")
