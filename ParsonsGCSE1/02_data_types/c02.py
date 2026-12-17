total = input("Total cost in pounds: ")
items = input("Number of items: ")
# start
each = float(total) / int(items)
each = round(each, 2)
print("Each item costs £" + str(each))
each = total / items #distractor
print("Each item costs £" + each) #distractor
# end
