record = input("Enter first,last,born,died: ")
# start
fields = record.split(",")
age = int(fields[3]) - int(fields[2])
print(fields[1] + ", " + fields[0] + " lived to " + str(age))
fields = record.split(" ") #distractor
age = fields[3] - fields[2] #distractor
# end
